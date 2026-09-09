import AdminShell from "./AdminShell";
import { AdminSceneAnchorEditor } from "@/components/admin/AdminSceneAnchorEditor";
import "./AdminSceneEditor.css";

export default function AdminSceneEditor() {
  return (
    <AdminShell eyebrow="WORKSPACE" title="실사 배치 편집">
      <div className="admin-scene-editor-page">
        <AdminSceneAnchorEditor />
      </div>
    </AdminShell>
  );
}
