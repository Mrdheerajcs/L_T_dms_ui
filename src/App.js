import React, { Suspense } from "react";
import { HashRouter as Router, Routes, Route } from "react-router-dom";
import { MenuProvider } from "./Components/MenuProvider";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import ProtectedRoute from "./Components/ProtectedRoute";
import ChatBotPopup from "./Components/ChatBotPopup";
import PageNotFound from "./Pages/PageNotFound";
import LoginPage from "./Pages/LoginPage";
import Notification from "./Data/Notification";
import { LanguageProvider } from "./i18n/LanguageContext";
import LicenseActivationPage from "./Pages/LicenseActivationPage";
import { HelpProvider } from "./Pages/Help/HelpProvider";
import HelpButton from "./Pages/Help/HelpButton";
import HelpPanel from "./Pages/Help/HelpPanel";


// Lazy load components
const Dashboard = React.lazy(() => import("./Pages/Dashboard"));
const Inbox = React.lazy(() => import("./Pages/Inbox"));
const Users = React.lazy(() => import("./Pages/Users"));
const Branches = React.lazy(() => import("./Pages/Branches"));
const Departments = React.lazy(() => import("./Pages/Departments"));
const Roles = React.lazy(() => import("./Pages/Roles"));
const Types = React.lazy(() => import("./Pages/Types"));
const Years = React.lazy(() => import("./Pages/Years"));
const Categories = React.lazy(() => import("./Pages/Categories"));
const Documents = React.lazy(() => import("./Pages/Documents"));
const Approves = React.lazy(() => import("./Pages/Approves"));
const ApprovedDocs = React.lazy(() => import("./Pages/ApprovedDocs"));
const RejectedDocs = React.lazy(() => import("./Pages/RejectedDocs"));
const ApproveByAdmin = React.lazy(() => import("./Pages/ApproveByAdmin"));
const RejectByAdmin = React.lazy(() => import("./Pages/RejectByAdmin"));
const UserRoleAssing = React.lazy(() => import("./Pages/UserRoleAssing"));
const ChangePasswordPage = React.lazy(() => import("./Pages/ChangePasswordPage"));
const SearchDoc = React.lazy(() => import("./Pages/SearchDoc"));
const SearchByScanning = React.lazy(() => import("./Pages/SearchByScanning"));
const BranchUsers = React.lazy(() => import("./Pages/Branch/BranchUsers"));
const DepartmentUsers = React.lazy(() => import("./Pages/Department/DepartmentUsers"));
const BranchDepartments = React.lazy(() => import("./Pages/Branch/BranchDepartments"));
const PendingUsers = React.lazy(() => import("./Pages/Department/PendingUsers"));
const UserReports = React.lazy(() => import("./Pages/UserReports"));
const DocumentsReport = React.lazy(() => import("./Pages/DocumentsReport"));
const ManageUserRoles = React.lazy(() => import("./Pages/ManageUserRoles"));
const ArchiveDoc = React.lazy(() => import("./Pages/ArchiveDoc"));
const ArchivesDoc = React.lazy(() => import("./Pages/ArchivesDoc"));
const AdminsOCR = React.lazy(() => import("./Pages/AdminsOCR"));
const BrAdminsOCR = React.lazy(() => import("./Pages/BrAdminsOCR"));
const DpAdminsOCR = React.lazy(() => import("./Pages/DpAdminsOCR"));
const AdminsOCRResponce = React.lazy(() => import("./Pages/AdminsOCRResponce"));
const Scanner = React.lazy(() => import("./Pages/Scanner"));
const IDCardGenerator = React.lazy(() => import("./Pages/IDCardGenerator"));
const FilesType = React.lazy(() => import("./Pages/FilesTypes"));
const RetentionPolicypage = React.lazy(() => import("./Pages/RetentionPolicypage"));
const AllowFunctionalityByRoles = React.lazy(() => import("./Pages/AllowFunctionalityByRoles"));
// const ArchivalDashboard = React.lazy(() => import("./Pages/ArchivalDashboard"));
const ArchivalDashboardP5 = React.lazy(() => import("./Pages/ArchiveDashboardP5"));
const FileComparepage = React.lazy(() => import("./Pages/FileComparepage"));
const ManageUserApplications = React.lazy(() => import("./Pages/ManageUserApplications"));
const TemplateMasters = React.lazy(() => import("./Pages/TemplateMasters"));
const AddFormReportss = React.lazy(() => import("./Pages/AddFormReportss"));
const AssignApplications = React.lazy(() => import("./Pages/AssignApplications"));
const RoleRightss = React.lazy(() => import("./Pages/RoleRightss"));
const AuditForms = React.lazy(() => import("./Pages/AuditForms"));
const WaitingRooms = React.lazy(() => import("./Pages/WaitingRooms"));
const DashboardnEW = React.lazy(() => import("./Pages/DashboardnEW"));
const ExportDatas = React.lazy(() => import("./Pages/ExportDatas"));
const Imports = React.lazy(() => import("./Pages/Imports"));
const LanguageMasters = React.lazy(() => import("./Pages/LanguageMasters"));
const TrashDocs = React.lazy(() => import("./Pages/TrashDocumentspage"));
const DuplicateFilesPages = React.lazy(() => import("./Pages/DuplicateFilesPages"));
const SharedDocuments = React.lazy(() => import("./Pages/SharedDocuments"));
const DocumentsDownloadedReport = React.lazy(() => import("./Pages/ReportsP/DocumentsDownloadedReport"));
const DocumentsArchivedReport = React.lazy(() => import("./Pages/ReportsP/DocumentsArchivedReport"));
const DocumentsUploadReport = React.lazy(() => import("./Pages/ReportsP/DocumentsUploadReport"));
const DocumentRetriveReports = React.lazy(() => import("./Pages/ReportsP/DocumentRetriveReports"));
const DocumentsTrashedReports = React.lazy(() => import("./Pages/ReportsP/DocumentTrashedReports"));
const DocumentsAuditReports = React.lazy(() => import("./Pages/ReportsP/DocumentsAuditReports"));
const OperatorManuals = React.lazy(() => import("./Pages/OperatorManuals"));
const DisposalRules = React.lazy(() => import("./Pages/DisposalRules"));
const DisposalQueue = React.lazy(() => import("./Pages/DisposalQueue"));
const DocumentLifecycles = React.lazy(() => import("./Pages/DocumentLifecycles"));



function App() {
  return (
    <MenuProvider>
      <LanguageProvider>
        <Router>
          <HelpProvider>

            <ChatBotPopup />

            <ToastContainer
              position="bottom-right"
              autoClose={5000}
              hideProgressBar={false}
              closeOnClick
              pauseOnHover
              draggable
            />
            <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}>
              <Routes>
                {/* 🔥 PUBLIC ROUTES */}
                <Route path="/" element={<LoginPage />} />
                <Route path="/activate" element={<LicenseActivationPage />} />
                <Route path="/notifications" element={<Notification />} />
                <Route path="/adminOCRResponce" element={<AdminsOCRResponce />} />
                <Route path="/profile" element={<ChangePasswordPage />} />

                {/* 🔥 PROTECTED ROUTES (Yahan LicenseGuard HATA DIYA HAI) */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/newDash" element={<Dashboard />} />
                  <Route path="/dashboard" element={<DashboardnEW />} />
                  <Route path="/inbox" element={<Inbox />} />
                  <Route path="/users" element={<Users />} />
                  <Route path="/branchusers" element={<BranchUsers />} />
                  <Route path="/Departmentusers" element={<DepartmentUsers />} />
                  <Route path="/create-branch" element={<Branches />} />
                  <Route path="/create-year" element={<Years />} />
                  <Route path="/create-department" element={<Departments />} />
                  <Route path="/create-departments" element={<BranchDepartments />} />
                  <Route path="/create-role" element={<Roles />} />
                  <Route path="/create-type" element={<Types />} />
                  <Route path="/create-category" element={<Categories />} />
                  <Route path="/approve-documents" element={<Approves />} />
                  <Route path="/total-approved" element={<ApproveByAdmin />} />
                  <Route path="/total-rejected" element={<RejectByAdmin />} />
                  <Route path="/userRoleAssing" element={<UserRoleAssing />} />
                  <Route path="/pendingRole" element={<PendingUsers />} />
                  <Route path="/all-documents" element={<Documents />} />
                  <Route path="/approvedDocs" element={<ApprovedDocs />} />
                  <Route path="/rejectedDocs" element={<RejectedDocs />} />
                  <Route path="/userReport" element={<UserReports />} />
                  <Route path="/manageUserRole" element={<ManageUserRoles />} />
                  <Route path="/documentReport" element={<DocumentsReport />} />
                  <Route path="/profile" element={<ChangePasswordPage />} />
                  <Route path="/search" element={<SearchDoc />} />
                  <Route path="/searchByScan" element={<SearchByScanning />} />
                  <Route path="/archive" element={<ArchiveDoc />} />
                  <Route path="/archivesuplod" element={<ArchivesDoc />} />
                  <Route path="/adminOcr" element={<AdminsOCR />} />
                  <Route path="/brAdminOcr" element={<BrAdminsOCR />} />
                  <Route path="/searchOcr" element={<DpAdminsOCR />} />
                  <Route path="/adminOCRResponce" element={<AdminsOCRResponce />} />
                  <Route path="/scan" element={<Scanner />} />
                  <Route path="/idcard" element={<IDCardGenerator />} />
                  <Route path="/create-fileType" element={<FilesType />} />
                  <Route path="/retentionpolicy" element={<RetentionPolicypage />} />

                  <Route path="/disposal-rules" element={<DisposalRules />} />
                  <Route path="/disposal-queue" element={<DisposalQueue />} />
                  <Route path="/document-lifecycle" element={<DocumentLifecycles />} />

                  {/* <Route path="/archivalDashboard" element={<ArchivalDashboard />} /> */}
                  <Route path="/archivalDashboard" element={<ArchivalDashboardP5 />} />
                  <Route path="/manage-allow-funcationality" element={<AllowFunctionalityByRoles />} />
                  <Route path="/FileCompare" element={<FileComparepage />} />
                  <Route path="/ManageUserApplications" element={<ManageUserApplications />} />
                  <Route path="/TemplateMasters" element={<TemplateMasters />} />
                  <Route path="/Audit-form" element={<AuditForms />} />
                  <Route path="/Add-form-reports" element={<AddFormReportss />} />
                  <Route path="/Assign-applications" element={<AssignApplications />} />
                  <Route path="/Role-rights" element={<RoleRightss />} />
                  <Route path="/Waiting-room" element={<WaitingRooms />} />
                  <Route path="/newDash" element={<DashboardnEW />} />

                  <Route path="/export" element={<ExportDatas />} />
                  <Route path="/import" element={<Imports />} />
                  <Route path="/LanguageMaster" element={<LanguageMasters />} />
                  <Route path="/trash-documents" element={<TrashDocs />} />
                  <Route path="/duplicate-files" element={<DuplicateFilesPages />} />
                  <Route path="/shared-documents" element={<SharedDocuments />} />
                  <Route path="/documents-archived-report" element={<DocumentsArchivedReport />} />
                  <Route path="/documents-downloaded-report" element={<DocumentsDownloadedReport />} />
                  <Route path="/documents-upload-report" element={<DocumentsUploadReport />} />
                  <Route path="/documents-retrive-report" element={<DocumentRetriveReports />} />
                  <Route path="/documents-trash-report" element={<DocumentsTrashedReports />} />
                  <Route path="/documents-audit-report" element={<DocumentsAuditReports />} />
                  <Route path="/operator-manuals" element={<OperatorManuals />} />
                </Route>

                {/* Fallback */}
                <Route path="*" element={<PageNotFound />} />
              </Routes>
            </Suspense>
            <HelpButton />
            <HelpPanel />

          </HelpProvider>

        </Router>
      </LanguageProvider>
    </MenuProvider>
  );
}

export default App;