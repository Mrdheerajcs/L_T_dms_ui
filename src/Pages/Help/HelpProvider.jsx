
import React, {
  createContext,
  useContext,
  useState,
  useEffect
} from "react";

import { useLocation } from "react-router-dom";
import { getPageHelp } from "../../context-help/helpApi";

const HelpContext = createContext(null);

const PAGE_MAP = {
  "/newDash": "dashboard",
  "/dashboard": "dashboard",
  "/inbox": "inbox",

  "/userRoleAssing": "pending-users",
  "/pendingRole": "pending-users",

  "/manageUserRole": "manage-user-roles",

  "/users": "users",
  "/branchusers": "users",
  "/Departmentusers": "users",


  "/create-branch": "branches",
  "/create-year": "years",
  "/create-department": "departments",
  "/create-departments": "branch-departments",
  "/create-role": "roles",
  "/create-type": "types",
  "/create-category": "categories",
  "/approve-documents": "approve-documents",
  "/total-approved": "approved-documents",
  "/total-rejected": "rejected-documents",
  "/all-documents": "documents",
  "/approvedDocs": "approved-documents",
  "/rejectedDocs": "rejected-documents",
  "/userReport": "user-reports",
  "/documentReport": "document-reports",
  "/search": "search-documents",
  "/searchByScan": "search-by-scan",
  "/archive": "archive",
  "/archivesuplod": "archives",
  "/adminOcr": "admin-ocr",
  "/brAdminOcr": "branch-admin-ocr",
  "/searchOcr": "department-admin-ocr",
  "/scan": "scanner",
  "/idcard": "id-card",
  "/create-fileType": "file-types",
  "/retentionpolicy": "retention-policy",
  "/archivalDashboard": "archival-dashboard",
  "/FileCompare": "file-compare",
  "/ManageUserApplications": "manage-user-applications",
  "/TemplateMasters": "template-masters",
  "/Audit-form": "audit-forms",
  "/Add-form-reports": "add-form-reports",
  "/Assign-applications": "assign-applications",
  "/Role-rights": "role-rights",
  "/Waiting-room": "waiting-rooms",
  "/export": "export-data",
  "/import": "import-data",
  "/LanguageMaster": "language-master",
  "/trash-documents": "trash-documents",
  "/duplicate-files": "duplicate-files",
  "/shared-documents": "shared-documents",
  "/documents-archived-report": "documents-archived-report",
  "/documents-downloaded-report": "documents-downloaded-report",
  "/documents-upload-report": "documents-upload-report",
  "/documents-retrive-report": "documents-retrieve-report",
  "/documents-trash-report": "documents-trash-report",
  "/documents-audit-report": "documents-audit-report",
  "/profile": "profile"
};

const normalizePath = (pathname) => {
  return pathname.replace(/\/+$/, "") || "/";
};

export const HelpProvider = ({ children }) => {

  const location = useLocation();

  const currentPath = normalizePath(location.pathname);

  const pageKey = PAGE_MAP[currentPath] || "general";

  const [isOpen, setIsOpen] = useState(false);
  const [helpData, setHelpData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {

    if (!isOpen) return;

    let cancelled = false;

    const fetchHelp = async () => {

      setLoading(true);
      setError("");

      try {

        const data = await getPageHelp(pageKey);

        if (!cancelled) {
          setHelpData(data);
        }

      } catch (err) {

        if (!cancelled) {
          setHelpData(null);

          setError(
            err.response?.status === 404
              ? "No help available for this page."
              : "Unable to load help content."
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchHelp();

    return () => {
      cancelled = true;
    };

  }, [pageKey, isOpen]);

  return (
    <HelpContext.Provider
      value={{
        pageKey,
        currentPath,
        isOpen,
        setIsOpen,
        helpData,
        loading,
        error
      }}
    >
      {children}
    </HelpContext.Provider>
  );
};

export const useHelp = () => {

  const context = useContext(HelpContext);

  if (!context) {
    throw new Error(
      "useHelp must be used inside HelpProvider"
    );
  }

  return context;
};
