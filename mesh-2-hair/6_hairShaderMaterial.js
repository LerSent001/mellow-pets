// mesh-2-hair c60789fc63832fad98aeb936698229a21e87273e / stages/6_hairShaderMaterial.ts · MIT · see LICENSE and build.mjs
export function updateHairPhysicsUniforms(material, active, pivot, translation, quaternion, guideDispTex, texWidth, texHeight) {
    const u = material.userData._hairTslUniforms;
    if (!u) return;
    u.uPhysicsActive.value = active ? 1.0 : 0.0;
    if (pivot) {
        u.uHeadPivot.value.set(pivot[0], pivot[1], pivot[2]);
    }
    if (translation) {
        u.uHeadTrans.value.copy(translation);
    }
    if (quaternion) {
        u.uHeadQuat.value.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    }
    if (guideDispTex) {
        u.uGuideDispTexNode.value = guideDispTex;
        u.uGuideDispTexSize.value.set(Math.max(1, texWidth ?? 1), Math.max(1, texHeight ?? 1));
    }
}
