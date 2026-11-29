import { AdminPortal } from "@/features/portal/components/AdminPortal";
import { ProFeaturesSettings } from "@/features/practice/components/ProFeaturesSettings";

export default function AdminNewsPage() {
  return (
    <div className="flex flex-col gap-5">
      <ProFeaturesSettings />
      <AdminPortal />
    </div>
  );
}
