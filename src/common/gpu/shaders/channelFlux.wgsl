// channelFlux.wgsl — the channel-length part of the pressure solve, done exactly.
//
// The red-black sweeps in pressure.wgsl move information a cell or two at a
// time. They settle eddy-sized errors in a frame, but an error as long as the
// channel would need hundreds of sweeps, and leaving it in is not subtle: every
// column of an incompressible channel must carry the inflow's flux at every
// moment, and an under-converged solve lets the whole channel surge and stall.
//
// So before the sweeps, that one error mode is removed directly. Seek a
// correction P(x) that is constant down each column. Summing the pressure
// equation over the fluid cells of column i, the vertical faces cancel and leave
//
//   A(i+½)·(P(i+1) − P(i)) − A(i−½)·(P(i) − P(i−1)) = r(i)
//
// where A counts the open faces between two columns and r is the column's summed
// residual. Nothing crosses the inflow (A(−½) = 0) and P = 0 past the outflow, so
// two running sums solve it: one along the channel for the flux through each
// face, one back from the outflow for the pressure. (This is the coarse level of
// a two-level multigrid solve, with columns as the coarse cells.)
//
// ── Three entry points, in order ──────────────────────────────────────────────
//   reduceColumns   r and A for every column, one invocation per column
//   solveColumns    the two running sums, in a single invocation
//   applyColumns    writes the warm-started pressure plus P

@group(0) @binding(0) var<uniform> u : SimUniforms;
@group(0) @binding(1) var pressureTex : texture_2d<f32>;
@group(0) @binding(2) var divergenceTex : texture_2d<f32>;
@group(0) @binding(3) var outTex : texture_storage_2d<r32float, write>;
// Per column: x = summed residual · h², y = open faces to the next column, z = P.
@group(0) @binding(4) var<storage, read_write> columns : array<vec4<f32>>;
@group(0) @binding(6) var obstacleTex : texture_2d<f32>;

// Last frame's pressure, rescaled to this step. The stored field is pressure × dt,
// so a change of time step would otherwise start the solve from the wrong size.
fn warmPressure(cell: vec2<i32>) -> f32 {
  return textureLoad(pressureTex, cell, 0).x * u.pressureWarmStart;
}

@compute @workgroup_size(64)
fn reduceColumns(@builtin(global_invocation_id) id: vec3<u32>) {
  let width = i32(u.gridSize.x);
  let x = i32(id.x);
  if (x >= width) {
    return;
  }

  let h = cellSize(u);
  var residual = 0.0;
  var openFaces = 0.0;
  for (var y = 0; y < i32(u.gridSize.y); y++) {
    let c = vec2<i32>(x, y);
    if (isSolidAt(obstacleTex, c, u)) {
      continue;
    }
    let centre = warmPressure(c);
    residual += textureLoad(divergenceTex, c, 0).x * h * h;

    if (x + 1 >= width) {
      // Outflow: p = 0 just past the edge.
      residual += centre;
      openFaces += 1.0;
    } else if (!isSolidAt(obstacleTex, c + vec2<i32>(1, 0), u)) {
      residual -= warmPressure(c + vec2<i32>(1, 0)) - centre;
      openFaces += 1.0;
    }
    if (x > 0 && !isSolidAt(obstacleTex, c - vec2<i32>(1, 0), u)) {
      residual -= warmPressure(c - vec2<i32>(1, 0)) - centre;
    }
  }
  columns[x] = vec4<f32>(residual, openFaces, 0.0, 0.0);
}

@compute @workgroup_size(1)
fn solveColumns() {
  let width = i32(u.gridSize.x);

  var flux = 0.0;
  for (var x = 0; x < width; x++) {
    flux += columns[x].x;
    columns[x].x = flux;
  }

  var pressure = 0.0;
  for (var x = width - 1; x >= 0; x--) {
    pressure -= columns[x].x / max(columns[x].y, 1.0);
    columns[x].z = pressure;
  }
}

@compute @workgroup_size(8, 8)
fn applyColumns(@builtin(global_invocation_id) id: vec3<u32>) {
  let cell = id.xy;
  if (!inGrid(cell, u)) {
    return;
  }

  let c = vec2<i32>(cell);
  if (isSolidAt(obstacleTex, c, u)) {
    textureStore(outTex, cell, vec4<f32>(0.0, 0.0, 0.0, 1.0));
    return;
  }
  textureStore(outTex, cell, vec4<f32>(warmPressure(c) + columns[c.x].z, 0.0, 0.0, 1.0));
}
