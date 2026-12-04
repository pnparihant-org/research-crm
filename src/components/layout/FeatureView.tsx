"use client";
// Renders one feature's screen. Every feature can be shown on every dashboard;
// where a feature has role-specific behaviour, the variant is picked from the role.
import type { FeatureId, TabRole } from "@/lib/tabRegistry";
import FillForm from "@/components/FillForm";
import BulkUpload from "@/components/BulkUpload";
import History from "@/components/History";
import UserSubmissionsTable from "@/components/shared/UserSubmissionsTable";
import UploadReports from "@/components/UploadReports";
import ChangePassword from "@/components/ChangePassword";
import AdminSubmissionsTable from "@/components/admin/AdminSubmissionsTable";
import AdminHistory from "@/components/admin/AdminHistory";
import AdminReports from "@/components/admin/AdminReports";
import AdminUploadReports from "@/components/admin/AdminUploadReports";
import AssignClients from "@/components/admin/AssignClients";
import ManageClients from "@/components/admin/ManageClients";
import ManageUsers from "@/components/admin/ManageUsers";
import SharedClients from "@/components/admin/SharedClients";
import MasterAdminSubmissions from "@/components/master-admin/MasterAdminSubmissions";
import ManageAdmins from "@/components/master-admin/ManageAdmins";
import ActiveUsers from "@/components/master-admin/ActiveUsers";
import ActionLogs from "@/components/master-admin/ActionLogs";
import FeatureControl from "@/components/master-admin/FeatureControl";

export default function FeatureView({
  feature,
  role,
  userName,
  onSubmitted,
}: {
  feature: FeatureId;
  role: TabRole;
  userName: string;
  onSubmitted: () => void;
}) {
  const isAdminLike = role !== "user";
  const accent = role === "master_admin" ? "purple" : role === "admin" ? "indigo" : "teal";

  switch (feature) {
    case "all-submissions":
      return role === "master_admin" ? <MasterAdminSubmissions /> : <AdminSubmissionsTable />;
    case "fill":
      return <FillForm onSubmitted={onSubmitted} userName={userName} isAdmin={isAdminLike} />;
    case "history":
      return isAdminLike ? <AdminHistory /> : <History />;
    case "bulk":
      return <BulkUpload onSubmitted={onSubmitted} userName={userName} isAdmin={isAdminLike} />;
    case "my-submissions":
      return <UserSubmissionsTable />;
    case "upload-reports":
      return <UploadReports />;
    case "user-reports":
      return <AdminReports />;
    case "admin-upload-reports":
      return <AdminUploadReports />;
    case "manage-admins":
      return <ManageAdmins />;
    case "manage-users":
      return <ManageUsers />;
    case "manage-clients":
      return <ManageClients />;
    case "assign-clients":
      return <AssignClients />;
    case "shared-clients":
      return <SharedClients accent={role === "master_admin" ? "purple" : "indigo"} />;
    case "active-users":
      return <ActiveUsers />;
    case "action-logs":
      return <ActionLogs />;
    case "security":
      return <ChangePassword accentColor={accent} />;
    case "feature-control":
      return <FeatureControl />;
  }
}
