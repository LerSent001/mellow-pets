// mesh-2-hair c60789fc63832fad98aeb936698229a21e87273e / strandFrameMath.ts · MIT · see LICENSE and build.mjs
export function computeCurvePointTangent(positions, strandBase, pointsPerStrand, p, outTan, fallbackTx = 0, fallbackTy = -1, fallbackTz = 0) {
    const last = pointsPerStrand - 1;
    const idx = strandBase + p * 3;
    const iPrev = p <= 0 ? idx : idx - 3;
    const iNext = p >= last ? idx : idx + 3;
    let tx = positions[iNext] - positions[iPrev];
    let ty = positions[iNext + 1] - positions[iPrev + 1];
    let tz = positions[iNext + 2] - positions[iPrev + 2];
    let tl = Math.hypot(tx, ty, tz);
    if (tl > 1e-6) {
        outTan[0] = tx / tl;
        outTan[1] = ty / tl;
        outTan[2] = tz / tl;
        return;
    }
    for(let step = 2; step <= last; step++){
        const kPrev = Math.max(0, p - step);
        const kNext = Math.min(last, p + step);
        if (kNext === kPrev) continue;
        const bPrev = strandBase + kPrev * 3;
        const bNext = strandBase + kNext * 3;
        tx = positions[bNext] - positions[bPrev];
        ty = positions[bNext + 1] - positions[bPrev + 1];
        tz = positions[bNext + 2] - positions[bPrev + 2];
        tl = Math.hypot(tx, ty, tz);
        if (tl > 1e-6) {
            outTan[0] = tx / tl;
            outTan[1] = ty / tl;
            outTan[2] = tz / tl;
            return;
        }
    }
    const fl = Math.hypot(fallbackTx, fallbackTy, fallbackTz);
    if (fl > 1e-6) {
        outTan[0] = fallbackTx / fl;
        outTan[1] = fallbackTy / fl;
        outTan[2] = fallbackTz / fl;
    } else {
        outTan[0] = 0;
        outTan[1] = -1;
        outTan[2] = 0;
    }
}
export function stepNormalBishopFrame(tx, ty, tz, prevNx, prevNy, prevNz, initNx, initNy, initNz, outFrame) {
    const nDotT = prevNx * tx + prevNy * ty + prevNz * tz;
    let fnx = prevNx - nDotT * tx;
    let fny = prevNy - nDotT * ty;
    let fnz = prevNz - nDotT * tz;
    let fnLen = Math.hypot(fnx, fny, fnz);
    if (fnLen > 1e-5) {
        fnx /= fnLen;
        fny /= fnLen;
        fnz /= fnLen;
    } else {
        const iDotT = initNx * tx + initNy * ty + initNz * tz;
        fnx = initNx - iDotT * tx;
        fny = initNy - iDotT * ty;
        fnz = initNz - iDotT * tz;
        fnLen = Math.hypot(fnx, fny, fnz);
        if (fnLen > 1e-5) {
            fnx /= fnLen;
            fny /= fnLen;
            fnz /= fnLen;
        } else {
            if (Math.abs(tz) < 0.9) {
                fnx = -tz * tx;
                fny = -tz * ty;
                fnz = 1 - tz * tz;
            } else {
                fnx = -ty * tx;
                fny = 1 - ty * ty;
                fnz = -ty * tz;
            }
            fnLen = Math.hypot(fnx, fny, fnz) || 1;
            fnx /= fnLen;
            fny /= fnLen;
            fnz /= fnLen;
        }
    }
    let sx = ty * fnz - tz * fny;
    let sy = tz * fnx - tx * fnz;
    let sz = tx * fny - ty * fnx;
    const sLen = Math.hypot(sx, sy, sz) || 1;
    sx /= sLen;
    sy /= sLen;
    sz /= sLen;
    outFrame[0] = sx;
    outFrame[1] = sy;
    outFrame[2] = sz;
    outFrame[3] = fnx;
    outFrame[4] = fny;
    outFrame[5] = fnz;
}
export function stepSideBishopFrame(tx, ty, tz, refSx, refSy, refSz, outFrame) {
    const dotST = refSx * tx + refSy * ty + refSz * tz;
    let sx = refSx - tx * dotST;
    let sy = refSy - ty * dotST;
    let sz = refSz - tz * dotST;
    let sl = Math.hypot(sx, sy, sz);
    if (sl < 1e-5) {
        if (Math.abs(ty) < 0.9) {
            sx = -tz;
            sy = 0;
            sz = tx;
        } else {
            sx = ty;
            sy = -tx;
            sz = 0;
        }
        sl = Math.hypot(sx, sy, sz) || 1;
    }
    sx /= sl;
    sy /= sl;
    sz /= sl;
    const fnx = sy * tz - sz * ty;
    const fny = sz * tx - sx * tz;
    const fnz = sx * ty - sy * tx;
    const fnl = Math.hypot(fnx, fny, fnz) || 1;
    outFrame[0] = sx;
    outFrame[1] = sy;
    outFrame[2] = sz;
    outFrame[3] = fnx / fnl;
    outFrame[4] = fny / fnl;
    outFrame[5] = fnz / fnl;
}
