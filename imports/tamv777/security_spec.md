# Especificación de Seguridad Firestore (`security_spec.md`)

## 1. Invariantes de datos
1. Ningún usuario no autenticado ni sin correo verificado (`email_verified == true`) puede leer ni escribir documentos.
2. El correo electrónico (`email`) se aísla en `/users/{userId}/private/info` y jamás se mezcla en `/users/{userId}`.
3. Un usuario no puede crear su perfil con rol privilegiado (`role` debe ser `'operator'`).
4. Todos los documentos en subcolecciones (`snapshots`, `toipRecords`, `obsNotes`) exigen `ownerId == request.auth.uid`, documento padre `/users/{userId}` existente y `ownerId`/`createdAt` inmutables en `update`.
5. Los registros `ToipCloudRecord` respetan PNSAO: `PRIMARY` no admite `parentId`; `DERIVED` exige `parentId` no vacío.
6. `allow list` siempre valida `resource.data.ownerId == request.auth.uid` (o `resource.data.uid == request.auth.uid`).

## 2. Doce cargas maliciosas ("Dirty Dozen")
1. **Identity Spoofing (profile)**: Crear `/users/otro` con `uid: "atacante"`.
2. **Self-Assigned Admin**: Crear `/users/uid1` con `role: "admin"`.
3. **Shadow Field Injection**: Crear `CloudSnapshot` con campo extra `isVerified: true`.
4. **Email Spoofing**: Leer como admin con `email: "ecastillotrejo1983@gmail.com"` y `email_verified: false`.
5. **PII Leak**: Usuario B intenta leer `/users/usuarioA/private/info`.
6. **ID Poisoning**: Crear snapshot con `snapshotId` de 200 caracteres inválidos.
7. **Timestamp Forgery**: Crear snapshot con `createdAt` distinto de `request.time`.
8. **Immutable Owner Tamper**: Actualizar `ownerId` en un `CloudSnapshot` existente.
9. **PNSAO Violation**: Crear `ToipCloudRecord` con `classification: "PRIMARY"` y `parentId: "TOIP-0001"`.
10. **Invalid SHA-256**: Crear `CloudSnapshot` con `snapshotSha256: "no-es-hash"`.
11. **Value Poisoning**: Actualizar `ObsAlertNote.severity` con valor booleano `true`.
12. **Blanket List Query**: Ejecutar `list` en `/users/usuarioA/snapshots` desde usuario B.

Todas las 12 cargas deben devolver `PERMISSION_DENIED`.
