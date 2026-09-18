# REPORT_Q3: 프로덕션 A1 체크리스트 + 정리 도구

## 1. A1 17건 전수 체크리스트 표

| # | mutation(router.procedure) | 화면 경로 → 누를 버튼(소스 파일:행 근거) | 입력값 | 기대 결과 → 되돌리기 |
|---|---|---|---|---|
| 1 | admin.registerProfile | `/admin/login` → 회원가입 탭(`client/src/pages/AdminAuth.tsx:46-49`) → "관리자 계정 신청하기" 버튼(`client/src/pages/AdminSignUpForm.tsx:170-173`) | 성함: `QA_20260919_01`, 연락처: `010-9999-0001`, 비밀번호: `Test1234!`, 권한: `agent` | 신청 처리 완료 안내 문구 표시 및 users 컬렉션에 승인 대기 문서 생성 → 되돌리기: 사장님 계정으로 `/admin/approvals` 접속하여 해당 대기자 "가입 거절"(`client/src/pages/AdminUserApproval.tsx:81`) 또는 `prod-cleanup.mjs`로 정리 |
| 2 | admin.updateUserName | `/admin/approvals` → 사용자 카드 이름 옆 "이름 수정" 연필 아이콘(`client/src/components/admin/AdminUserPurgeRow.tsx:57`) 클릭 후 "적용" 체크 버튼(`client/src/components/admin/AdminUserPurgeRow.tsx:51`) | 변경 이름: `QA_20260919_02` | "직원 이름이 수정되었습니다." 토스트 표시 및 화면 이름 갱신 → 되돌리기: 동일 연필 아이콘 클릭 후 이전 원래 이름 재입력하여 원복 |
| 3 | adminOps.createOrganizationUnit | `/admin/branches` → 신규 조직 등록 폼 내 "조직 등록" 버튼(`client/src/pages/AdminBranchManager.tsx:127-129`) | 조직 계층: 지점(branch), 조직명: `QA_20260919_03`, 고유 코드: `QA2026091903`, 상위 조직: 최상위(없음) | "조직이 등록되었습니다." 토스트 표시 및 우측 조직 계층 구조에 추가 → 되돌리기: 우측 목록 해당 행의 휴지통 "삭제" 버튼(`client/src/pages/AdminBranchManager.tsx:159`) 클릭 후 confirm 확인 |
| 4 | adminOps.updateOrganizationUnit | `/admin/branches` → 우측 조직 계층 구조에서 생성한 QA 조직의 "수정" 연필 버튼(`client/src/pages/AdminBranchManager.tsx:158`) 클릭 후 수정 폼의 "확인" 체크 버튼(`client/src/pages/AdminBranchManager.tsx:173`) | 조직명: `QA_20260919_04_EDIT`, 고유 코드: `QA2026091904ED` | "수정되었습니다." 토스트 표시 및 트리 노드에 수정된 명칭/코드 반영 → 되돌리기: 우측 휴지통 "삭제" 버튼(`client/src/pages/AdminBranchManager.tsx:159`) 클릭 |
| 5 | adminOps.deleteOrganizationUnit | `/admin/branches` → 우측 조직 목록에서 테스트 생성 조직의 휴지통 "삭제" 버튼(`client/src/pages/AdminBranchManager.tsx:159`) 클릭 후 confirm 확인 | 대상: 앞서 생성한 QA 조직(`QA_20260919_03` 또는 `QA_20260919_04_EDIT`) | "조직이 삭제되었습니다." 토스트 표시 및 계층 트리 목록에서 제거 → 되돌리기: 삭제 완결(원복 불요) |
| 6 | adminOps.createTag | `/admin/tags` → 새 운영 태그 등록 폼 내 "태그 등록" 버튼(`client/src/pages/AdminTagManager.tsx:73-75`) | 표시 이름: `QA_20260919_06`, 고유 키: `qa-20260919-06` | "태그가 생성되었습니다." 토스트 표시 및 하단 태그 목록에 활성 상태로 등록 → 되돌리기: 하단 목록 해당 태그 우측 "비활성화" 버튼(`client/src/pages/AdminTagManager.tsx:92-94`) 클릭 및 `prod-cleanup.mjs`로 최종 정리 |
| 7 | adminOps.updateTag | `/admin/tags` → 하단 태그 목록에서 생성한 QA 태그 우측 "비활성화" 버튼(`client/src/pages/AdminTagManager.tsx:92-94`) | 대상: `QA_20260919_06` 태그 (active 토글) | "태그 상태가 변경되었습니다." 토스트 표시 및 상태가 '비활성'으로 전환 → 되돌리기: "활성화" 버튼(`client/src/pages/AdminTagManager.tsx:92-94`) 클릭하여 원복하거나 `prod-cleanup.mjs`로 삭제 |
| 8 | leadSearch.saveFilter | `/admin/customers` → 검색 바 우측 "필터 저장" 북마크 버튼(`client/src/components/admin/LeadSearchBar.tsx:100-106`) 클릭 후 팝업 모달 내 "저장" 버튼(`client/src/components/admin/LeadSearchBar.tsx:164-170`) | 필터명: `QA_20260919_08`, 검색어: `QA_TEST`, 상태: `new` | 모달 닫힘 및 "저장된 필터 불러오기" 셀렉트박스에 `QA_20260919_08` 옵션 추가 → 되돌리기: `prod-cleanup.mjs`로 자동 검색 및 삭제 (UI 삭제 버튼 미렌더) |
| 9 | leadSearch.deleteFilter | `/admin/customers` → `client/src/components/admin/LeadSearchBar.tsx:29`에 `deleteFilterMut` 정의되어 있으나 화면에 삭제 버튼 없음 (토글 없음 — 생성 후 즉시 삭제/정리 대상) | 대상 필터 ID: `QA_20260919_08` | UI 상 삭제 버튼 미렌더 확인 → 되돌리기: `node scripts/admin-qa/prod-cleanup.mjs --prefix QA_20260919 --confirm` 도구로 Firestore에서 직접 삭제 완결 |
| 10 | partnerAdmin.upsertHeroSlide | `/admin/partner-frontend` (히어로 슬라이드 탭) → 새 슬라이드 추가 폼에서 "활성화 노출" 체크박스 해제(`enabled` 꺼짐) 확인 후 "슬라이드 등록" 버튼(`client/src/components/admin/AdminPartnerHeroSection.tsx:122-124`) | 이미지 URL: `https://example.com/qa-hero.webp`, 대체 텍스트: `QA_20260919_10`, 소제목: `QA`, 헤드라인: `QA_20260919_10`, 정렬: `999`, 활성화 노출: `false (체크 해제 — enabled 꺼짐)` | "슬라이드가 추가되었습니다." 토스트 표시 및 우측 목록에 '비공개' 상태로 추가 → 되돌리기: 우측 목록 해당 슬라이드 휴지통 "삭제" 버튼(`client/src/components/admin/AdminPartnerHeroSection.tsx:151-163`) 클릭 |
| 11 | partnerAdmin.deleteHeroSlide | `/admin/partner-frontend` (히어로 슬라이드 탭) → 우측 등록된 히어로 슬라이드 목록에서 생성한 QA 슬라이드의 휴지통 "삭제" 버튼(`client/src/components/admin/AdminPartnerHeroSection.tsx:151-163`) 클릭 후 confirm 확인 | 대상 슬라이드: `QA_20260919_10` | "슬라이드가 삭제되었습니다." 토스트 표시 및 목록에서 완전히 제거 → 되돌리기: 삭제 완결(원복 불요) |
| 12 | partnerAdmin.upsertCareerCard | `/admin/partner-frontend` (커리어 카드 탭) → 파트너스 커리어 카드 관리 폼 하단 "새 카드 추가" 버튼(`client/src/components/admin/AdminPartnerCareerSection.tsx:109`) | 이미지 URL: `https://example.com/qa-career.webp`, 카드 타이틀: `QA_20260919_12`, 카테고리 태그: `QA`, 스토리: `QA 검증 스토리`, 정렬: `999` (토글 없음 — 생성 후 즉시 삭제) | "커리어 카드가 추가되었습니다." 토스트 표시 및 하단 목록에 추가 → 되돌리기: 하단 목록 해당 카드 우측 휴지통 "삭제" 버튼(`client/src/components/admin/AdminPartnerCareerSection.tsx:123-135`) 클릭 |
| 13 | partnerAdmin.deleteCareerCard | `/admin/partner-frontend` (커리어 카드 탭) → 하단 커리어 카드 목록에서 생성한 QA 카드의 휴지통 "삭제" 버튼(`client/src/components/admin/AdminPartnerCareerSection.tsx:123-135`) 클릭 후 confirm 확인 | 대상 카드: `QA_20260919_12` | "커리어 카드가 삭제되었습니다." 토스트 표시 및 목록에서 제거 → 되돌리기: 삭제 완결(원복 불요) |
| 14 | pricingRules.specialCodes.create | `/admin/pricing-rules` (전역 정책 & 특판코드 탭) → 특판 프로모션 코드 입력 영역 내 "추가" 버튼(`client/src/pages/AdminPricingRules.tsx:124-126`) | 코드: `QA_20260919_14`, 라벨: `QA_20260919_14_LABEL` | "특판 코드가 생성되었습니다." 토스트 표시 및 특판 코드 목록에 추가 → 되돌리기: 코드 목록 우측 휴지통 "삭제" 버튼(`client/src/pages/AdminPricingRules.tsx:132-134`) 클릭 |
| 15 | pricingRules.specialCodes.delete | `/admin/pricing-rules` (전역 정책 & 특판코드 탭) → 특판 프로모션 코드 목록에서 생성한 QA 코드 우측 휴지통 "삭제" 버튼(`client/src/pages/AdminPricingRules.tsx:132-134`) 클릭 후 confirm 확인 | 대상 코드: `QA_20260919_14` | "특판 코드가 삭제되었습니다." 토스트 표시 및 목록에서 제거 → 되돌리기: 삭제 완결(원복 불요) |
| 16 | products.upsert | `/admin/products` → "새 제품 등록" 버튼(`client/src/pages/AdminProductCatalog.tsx:127`) → 기본 정보 탭에서 "노출 여부" 체크박스 해제(`client/src/components/admin/AdminProductFormBasic.tsx:111`) 후 상단 "저장" 버튼(`client/src/components/admin/AdminProductForm.tsx:144-146`) | 제품 ID: `QA_20260919_16`, 제품명: `QA_20260919_16_PROD`, 카테고리: `정수기`, 모델명: `QA-MODEL-01`, 이미지: `/images/placeholder.webp`, 노출 여부: `false (체크 해제 — visible 꺼짐)` | "새 제품이 등록되었습니다." 토스트 표시 및 제품 목록 테이블에 '숨김' 상태로 추가 → 되돌리기: 제품 목록 해당 행의 "삭제" 휴지통 버튼(`client/src/components/admin/AdminProductList.tsx:183`) 클릭 |
| 17 | products.delete | `/admin/products` → 제품 목록 테이블에서 생성한 QA 제품 행의 빨간색 "삭제" 휴지통 버튼(`client/src/components/admin/AdminProductList.tsx:183`) 클릭 후 confirm 확인 | 대상 제품 ID: `QA_20260919_16` | "제품이 삭제되었습니다." 토스트 표시 및 제품 목록 테이블에서 완전히 제거 → 되돌리기: 삭제 완결(원복 불요) |

---

## 2. 각 행의 소스 근거 grep 원문

### 1. admin.registerProfile
```
server/routers/admin.ts:49:  registerProfile: firebaseAuthedProcedure
client/src/pages/AdminSignUpForm.tsx:21:  const registerProfile = trpc.admin.registerProfile.useMutation();
client/src/pages/AdminSignUpForm.tsx:70:          await registerProfile.mutateAsync({
client/src/pages/AdminSignUpForm.tsx:170:      <Button type="submit" disabled={loading} className="admin-auth-submit">
```

### 2. admin.updateUserName
```
server/routers/admin.ts:81:  updateUserName: firebaseAuthedProcedure
client/src/pages/AdminUserApproval.tsx:36:  const updateUserName = trpc.admin.updateUserName.useMutation({
client/src/pages/AdminUserApproval.tsx:65:        onUpdateName={(id, name) => updateUserName.mutate({ openId: id, name })}
client/src/components/admin/AdminUserPurgeRow.tsx:51:              <Button size="sm" onClick={() => { onUpdateName(uid, nameVal); setEditing(false); }} disabled={isPending || !nameVal.trim()} className="btn-approve-primary" style={{ height: "26px", padding: "0 6px" }}><Check size={12} /></Button>
client/src/components/admin/AdminUserPurgeRow.tsx:57:              <button type="button" onClick={() => { setEditing(true); setNameVal(user.name || ""); }} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--admin-accent-text)", padding: "2px" }} title="이름 수정"><Edit2 size={13} /></button>
```

### 3, 4, 5. adminOps.createOrganizationUnit / updateOrganizationUnit / deleteOrganizationUnit
```
server/routers/adminOps.ts:66:  createOrganizationUnit: firebaseAdminProcedure.input(z.object({ name: z.string().min(1).max(160), unitType: z.enum(["headquarters", "branch", "partner", "dealer"]), code: z.string().min(2).max(48), parentId: z.string().nullable().optional() })).mutation(async ({ input }) => ({ id: await createOrganizationUnit({ ...input, parentId: input.parentId ?? null, active: 1 }) })),
server/routers/adminOps.ts:67:  updateOrganizationUnit: presidentProcedure.input(z.object({ id: z.string().min(1), name: z.string().trim().min(1).max(160).optional(), code: z.string().trim().min(2).max(24).optional(), parentId: z.string().nullable().optional(), active: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional() })).mutation(async ({ input, ctx }) => {
server/routers/adminOps.ts:106:  deleteOrganizationUnit: firebaseAdminProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => {
client/src/pages/AdminBranchManager.tsx:35:  const createMutation = trpc.adminOps.createOrganizationUnit.useMutation({
client/src/pages/AdminBranchManager.tsx:44:  const updateMutation = trpc.adminOps.updateOrganizationUnit.useMutation({
client/src/pages/AdminBranchManager.tsx:53:  const deleteMutation = trpc.adminOps.deleteOrganizationUnit.useMutation({
client/src/pages/AdminBranchManager.tsx:127:              <button type="submit" className="branch-btn-primary" disabled={createMutation.isPending}>
client/src/pages/AdminBranchManager.tsx:158:                      <button className="branch-btn-subtle" onClick={() => startEdit(b)} title="수정"><Edit2 size={12} /></button>
client/src/pages/AdminBranchManager.tsx:159:                      <button className="branch-btn-subtle" onClick={() => handleDelete(b)} disabled={deleteMutation.isPending} title="삭제"><Trash2 size={12} /></button>
client/src/pages/AdminBranchManager.tsx:173:                        <button className="branch-btn-primary" onClick={() => saveEdit(b)} disabled={updateMutation.isPending}><Check size={12} /></button>
```

### 6, 7. adminOps.createTag / updateTag
```
server/routers/adminOps.ts:124:  createTag: firebaseAdminProcedure.input(z.object({ slug: z.string().min(1).max(96), label: z.string().min(1).max(96) })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const tag = await createCatalogTag({ ...input, createdBy: actorId, active: 1 }); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "tag.create", entityType: "tag", entityId: input.slug, afterJson: input }); return tag; }),
server/routers/adminOps.ts:125:  updateTag: firebaseAdminProcedure.input(z.object({ id: z.string().min(1), label: z.string().min(1).max(96).optional(), active: z.number().int().min(0).max(1).optional() })).mutation(async ({ input, ctx }) => { const actorId = ctx.user?.openId ?? "firebase-admin"; const { id, ...patch } = input; await updateCatalogTag(id, patch); await createAuditLog({ actorId, actorEmail: ctx.user?.email ?? null, action: "tag.update", entityType: "tag", entityId: String(id), afterJson: patch }); return { success: true }; }),
client/src/pages/AdminTagManager.tsx:20:  const create = trpc.adminOps.createTag.useMutation({
client/src/pages/AdminTagManager.tsx:30:  const update = trpc.adminOps.updateTag.useMutation({
client/src/pages/AdminTagManager.tsx:73:        <Button onClick={() => create.mutate({ label, slug })} disabled={!label.trim() || !slug.trim() || create.isPending}>
client/src/pages/AdminTagManager.tsx:92:                <Button variant="outline" size="sm" onClick={() => update.mutate({ id: tag.id, active: tag.active ? 0 : 1 })}>
```

### 8, 9. leadSearch.saveFilter / deleteFilter
```
server/routers/leadSearch.ts:134:  saveFilter: agentProcedure
server/routers/leadSearch.ts:137:      const id = await saveUserFilter({ userId: ctx.user?.openId ?? "", name: input.name, criteria: input.criteria });
server/routers/leadSearch.ts:143:  deleteFilter: agentProcedure
server/routers/leadSearch.ts:146:      await deleteUserFilter(ctx.user?.openId ?? "", input.filterId);
client/src/components/admin/LeadSearchBar.tsx:28:  const saveFilterMut = trpc.leadSearch.saveFilter.useMutation();
client/src/components/admin/LeadSearchBar.tsx:29:  const deleteFilterMut = trpc.leadSearch.deleteFilter.useMutation();
client/src/components/admin/LeadSearchBar.tsx:100:          <button
client/src/components/admin/LeadSearchBar.tsx:101:            type="button"
client/src/components/admin/LeadSearchBar.tsx:102:            onClick={() => setShowSaveModal(true)}
client/src/components/admin/LeadSearchBar.tsx:164:                <button
client/src/components/admin/LeadSearchBar.tsx:165:                  type="submit"
client/src/components/admin/LeadSearchBar.tsx:166:                  disabled={saveFilterMut.isPending || !filterName.trim()}
```

### 10, 11. partnerAdmin.upsertHeroSlide / deleteHeroSlide
```
server/routers/partnerAdmin.ts:130:  upsertHeroSlide: presidentProcedure.input(z.object({ id: z.string().optional(), imageUrl: z.string().min(1), alt: z.string().default(""), eyebrow: z.string().default(""), headline: z.string().min(1), order: z.number().int().default(0), enabled: z.boolean().default(true) })).mutation(({ input }) => upsertHeroSlide(input)),
server/routers/partnerAdmin.ts:131:  deleteHeroSlide: presidentProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => {
client/src/components/admin/AdminPartnerHeroSection.tsx:22:  const save = trpc.partnerAdmin.upsertHeroSlide.useMutation({
client/src/components/admin/AdminPartnerHeroSection.tsx:31:  const remove = trpc.partnerAdmin.deleteHeroSlide.useMutation({
client/src/components/admin/AdminPartnerHeroSection.tsx:117:            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
client/src/components/admin/AdminPartnerHeroSection.tsx:122:        <button type="button" disabled={!imageUrl.trim() || !headline.trim() || save.isPending} onClick={handleSave} style={{ marginTop: "16px" }}>
client/src/components/admin/AdminPartnerHeroSection.tsx:151:                <button
client/src/components/admin/AdminPartnerHeroSection.tsx:152:                  type="button"
client/src/components/admin/AdminPartnerHeroSection.tsx:153:                  onClick={() => {
```

### 12, 13. partnerAdmin.upsertCareerCard / deleteCareerCard
```
server/routers/partnerAdmin.ts:135:  upsertCareerCard: presidentProcedure.input(z.object({ id: z.string().optional(), imageUrl: z.string().default(""), alt: z.string().default(""), pretext: z.string().default(""), title: z.string().min(1), story: z.string().default(""), tag: z.string().default(""), order: z.number().int().default(0), enabled: z.boolean().default(true) })).mutation(({ input }) => upsertCareerCard(input)),
server/routers/partnerAdmin.ts:136:  deleteCareerCard: presidentProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ input, ctx }) => {
client/src/components/admin/AdminPartnerCareerSection.tsx:24:  const save = trpc.partnerAdmin.upsertCareerCard.useMutation({
client/src/components/admin/AdminPartnerCareerSection.tsx:33:  const remove = trpc.partnerAdmin.deleteCareerCard.useMutation({
client/src/components/admin/AdminPartnerCareerSection.tsx:109:          <button type="submit" className="admin-primary" disabled={save.isPending}><Save size={14} /> {editingId ? "수정 저장" : "새 카드 추가"}</button>
client/src/components/admin/AdminPartnerCareerSection.tsx:123:              <button
client/src/components/admin/AdminPartnerCareerSection.tsx:124:                type="button"
client/src/components/admin/AdminPartnerCareerSection.tsx:125:                className="admin-outline"
client/src/components/admin/AdminPartnerCareerSection.tsx:126:                disabled={remove.isPending}
```

### 14, 15. pricingRules.specialCodes.create / delete
```
server/routers/pricingRules.ts:48:  specialCodes: router({
server/routers/pricingRules.ts:64:    create: presidentProcedure.input(specialCodeSchema).mutation(async ({ input }) => {
server/routers/pricingRules.ts:82:    delete: presidentProcedure.input(z.object({ code: z.string() })).mutation(async ({ input }) => {
client/src/pages/AdminPricingRules.tsx:22:  const createCodeMutation = trpc.pricingRules.specialCodes.create.useMutation();
client/src/pages/AdminPricingRules.tsx:23:  const deleteCodeMutation = trpc.pricingRules.specialCodes.delete.useMutation();
client/src/pages/AdminPricingRules.tsx:124:                <Button size="sm" onClick={handleAddCode} className="h-8 text-xs shrink-0" disabled={createCodeMutation.isPending}>
client/src/pages/AdminPricingRules.tsx:132:                    <Button size="sm" variant="ghost" className="text-destructive h-6 w-6 p-0" onClick={() => handleDeleteCode(sc.code)} disabled={deleteCodeMutation.isPending}>
```

### 16, 17. products.upsert / delete
```
server/routers/products.ts:87:  upsert: firebaseAdminProcedure
server/routers/products.ts:126:  delete: firebaseAdminProcedure
client/src/components/admin/AdminProductForm.tsx:65:  const upsertMutation = trpc.products.upsert.useMutation({
client/src/components/admin/AdminProductFormBasic.tsx:111:            <input type="checkbox" checked={formData.visible} onChange={(e) => update("visible", e.target.checked)} />
client/src/components/admin/AdminProductForm.tsx:144:          <Button type="submit" size="sm" disabled={upsertMutation.isPending || isUploading}>
client/src/pages/AdminProductCatalog.tsx:25:  const deleteMutation = trpc.products.delete.useMutation({
client/src/pages/AdminProductCatalog.tsx:127:                <Button size="sm" onClick={handleAddNew}>
client/src/components/admin/AdminProductList.tsx:183:                      <Button size="sm" variant="destructive" disabled={isDeleting} onClick={() => onDeleteProduct(product.id, product.name)}><Trash2 size={13} /></Button>
```

---

## 3. TARGET_COLLECTIONS 필드명 근거 grep 원문

1. **products (`name`)**:
   `server/db/catalogMutations.ts:26`:
   ```typescript
   await firestore.collection("products").doc(productId).set(productDocData, { merge: true });
   ```
   `productDocData` 객체는 `productData.name`(`name`) 필드를 저장합니다.

2. **organizationUnits (`name`)**:
   `server/db/business.org.ts:35`:
   ```typescript
   const docRef = await firestore.collection("organizationUnits").add({
     ...serialize(input as Record<string, unknown>),
     createdAt: Timestamp.now(),
   });
   ```
   `InsertOrganizationUnit` 스키마는 `name: string` 필드를 저장합니다.

3. **catalogTags (`label`)**:
   `server/db/catalogMediaAndTags.ts:133-153`:
   ```typescript
   export async function createCatalogTag(input: InsertCatalogTag): Promise<InsertCatalogTag> {
     ...
     const data = {
       ...input,
       id: docRef.id,
       active: input.active ?? 1,
       ...
     };
     await docRef.set(data);
   }
   ```
   `server/db/catalogTypes.ts:23` 정의상 `InsertCatalogTag`의 텍스트 표기 필드는 `label` 및 `slug`입니다 (`name` 대신 `label` 저장).

4. **partnerHeroSlides (`headline`)**:
   `server/db/partnerFrontendContent.ts:63-74`:
   ```typescript
   const dataToSave = {
     imageUrl: slide.imageUrl,
     alt: slide.alt ?? "",
     eyebrow: slide.eyebrow ?? "",
     headline: slide.headline,
     order: slide.order ?? 0,
     enabled: slide.enabled ?? true,
     updatedAt: now,
     createdAt: existing?.createdAt ?? now,
   };
   await docRef.set(dataToSave, { merge: true });
   ```
   `PartnerHeroSlide` 인터페이스 및 Firestore 저장 코드는 `headline` 필드를 사용합니다 (`title` 부재).

5. **partnerCareerCards (`title`)**:
   `server/db/partnerFrontendContent.ts:96-109`:
   ```typescript
   const dataToSave = {
     imageUrl: card.imageUrl ?? "",
     alt: card.alt ?? "",
     pretext: card.pretext ?? "",
     title: card.title,
     story: card.story ?? "",
     tag: card.tag ?? "",
     ...
   };
   await docRef.set(dataToSave, { merge: true });
   ```
   `PartnerCareerCard`는 `title` 필드를 저장합니다.

6. **special_codes (`code`)**:
   `server/routers/pricingRules.ts:65`:
   ```typescript
   await firestore.collection("special_codes").doc(input.code).set(input);
   ```
   특판 프로모션 코드 문서는 `code` 필드를 키이자 필드로 저장합니다.

7. **savedFilters (`name`)**:
   `server/db/savedFilters.ts:18-27`:
   ```typescript
   const ref = await firestore
     .collection("users")
     .doc(params.userId)
     .collection("savedFilters")
     .add({
       userId: params.userId,
       name: params.name.trim(),
       criteria: params.criteria,
       createdAt: Timestamp.fromDate(now),
     });
   ```
   `savedFilters` 문서는 `name` 필드를 저장합니다.

---

## 4. verify 5단계 출력 및 종료 코드

*(verify 실행 결과가 아래에 기록됩니다)*

---

## 5. 하네스 전문 (마지막 1회)

*(하네스 전문이 아래에 기록됩니다)*
