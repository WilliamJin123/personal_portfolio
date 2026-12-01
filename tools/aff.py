# usage: uv run --with numpy --with opencv-python-headless python tools/aff.py public/seq/dawn [public/seq/dawn/m]
# per frame pair k -> k+1: camera motion as one affine (DIS dense flow at half res, Huber IRLS over all points; RANSAC flipped between cloud layers) -> <dir>/aff.json
# then smoothed over time (the camera move is smooth; per-pair noise reads as wobble)
# film.ts warps frames k and k+1 to the scroll's in-between point and crossfades them (12 fps tilt: ~10 px per frame step otherwise)
# out: [[a, b, c, d, e, f], ...] canvas setTransform order, frame px (x' = a x + c y + e, y' = b x + d y + f)
import sys, glob, json, cv2, numpy as np

for d in sys.argv[1:]:
    fs = sorted(glob.glob(d + '/[0-9][0-9][0-9].jpg'))
    h0, w0 = cv2.imread(fs[0]).shape[:2]
    g = [cv2.resize(cv2.cvtColor(cv2.imread(f), cv2.COLOR_BGR2GRAY), (w0 // 2, h0 // 2)) for f in fs]
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    ys, xs = np.mgrid[0:h0 // 2:4, 0:w0 // 2:4]
    P = np.stack([xs.ravel(), ys.ravel()], 1).astype(np.float32)
    out = []
    for i in range(len(g) - 1):
        f = dis.calc(g[i], g[i + 1], None)[::4, ::4].reshape(-1, 2)
        X = np.stack([P[:, 0], P[:, 1], np.ones(len(P))], 1); Q = P + f; w = np.ones(len(P))
        for _ in range(6):
            Ax = np.linalg.lstsq(X * w[:, None], Q[:, 0] * w, rcond=None)[0]; Ay = np.linalg.lstsq(X * w[:, None], Q[:, 1] * w, rcond=None)[0]
            r = np.hypot(X @ Ax - Q[:, 0], X @ Ay - Q[:, 1]); w = np.sqrt(1 / np.maximum(r, 1.0))  # Huber, 1 px (half res)
        out.append([Ax[0], Ay[0], Ax[1], Ay[1], Ax[2] * 2, Ay[2] * 2])
    a = np.array(out); k = np.array([1, 2, 3, 2, 1], float); k /= k.sum()
    sm = np.stack([np.convolve(np.pad(a[:, j], 2, mode='edge'), k, mode='valid') for j in range(6)], 1)
    json.dump([[round(float(v), 5) for v in r[:4]] + [round(float(v), 2) for v in r[4:]] for r in sm], open(d + '/aff.json', 'w'), separators=(',', ':'))
    print(d, w0, 'x', h0, len(out), 'pairs')
