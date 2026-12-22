import React, { useState, useEffect, useMemo, useRef } from "react";
import axios from "axios";
import { useLocation, useNavigate } from 'react-router-dom';
import { MdRemoveRedEye, MdOutlineClose } from "react-icons/md";
import { IoIosArrowForward, IoIosArrowBack } from "react-icons/io";
import LegalHoldModal from '../Components/LegalHoldModal';
import { releaseLegalHold } from '../API/legalHoldApi';

import { LuLockOpen, LuFileLock } from "react-icons/lu";

import {
  PencilIcon,
  MagnifyingGlassIcon,
  EyeIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  ArrowDownTrayIcon,
  QrCodeIcon,
  ArrowPathIcon,
  DocumentIcon,
  XMarkIcon,
  PrinterIcon,
  TrashIcon,
  CheckIcon,
  ShareIcon,
  ClockIcon,
  UserGroupIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/solid";
import { API_HOST, DOCUMENTHEADER_API, FILETYPE_API, SYSTEM_ADMIN, BRANCH_ADMIN, DEPARTMENT_ADMIN, USER } from "../API/apiConfig";
import apiClient from "../API/apiClient";
import FilePreviewModal from "../Components/FilePreviewModal";
import LoadingComponent from "../Components/LoadingComponent";
import Popup from "../Components/Popup";
import PublishToOperatorsButton from "../Components/PublishToOperatorsButton"; // 🆕 operator manuals
import AutoTranslate from '../i18n/AutoTranslate';
import DocContextMenu from "../Components/DocContextMenu"; // 🆕 copy / paste
import useFavorites from "../Components/useFavorites"; // 🆕 favorites + classifications
import PasteDialog from "../Components/PasteDialog"; // 🆕 copy / paste
import { getClipboard, setClipboard, clearClipboard, subscribeClipboard, isArchivedDoc, archivedNotice } from "../Components/docClipboard"; // 🆕 copy / paste
import { useLanguage } from '../i18n/LanguageContext';

const ApprovedDoc = () => {
  const {
    currentLanguage,
    defaultLanguage,
    translationStatus,
    isTranslationNeeded,
    availableLanguages,
    changeLanguage,
    translate,
    preloadTranslationsForTerms
  } = useLanguage();

  const navigate = useNavigate();
  const location = useLocation();
  const [documents, setDocuments] = useState([]);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [qrCodeUrl, setQrCodeUrl] = useState(null);
  const [highlightedDocId, setHighlightedDocId] = useState(null);
  const [blobUrl, setBlobUrl] = useState("");
  const [contentType, setContentType] = useState("");
  const [selectedDocFile, setSelectedDocFiles] = useState(null);
  const [searchFileTerm, setSearchFileTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [openingFileIndex, setOpeningFileIndex] = useState(null);
  const [viewFileTypeModel, setViewFileTypeModel] = useState(false);
  const [filesType, setFilesType] = useState([]);
  const [openingFiles, setOpeningFiles] = useState(null);

  // State for file-level trash
  const [fileToDelete, setFileToDelete] = useState(null);
  const [confirmDeleteModalVisible, setConfirmDeleteModalVisible] = useState(false);
  const [isDeleteConfirmDisabled, setIsDeleteConfirmDisabled] = useState(false);
  const [popupMessage, setPopupMessage] = useState(null);

  // 🆕 copy / paste
  const [clipboard, setClipboardState] = useState(getClipboard());
  const [pasteOpen, setPasteOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState(null); // { x, y, doc }

  // State for document-level bulk delete
  const [selectedDocuments, setSelectedDocuments] = useState([]);
  const [selectAllDocsChecked, setSelectAllDocsChecked] = useState(false);
  const [bulkDocDeleteModalVisible, setBulkDocDeleteModalVisible] = useState(false);
  const [isBulkDocDeleting, setIsBulkDocDeleting] = useState(false);

  // State for file-level bulk delete (inside modal)
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [selectAllFilesChecked, setSelectAllFilesChecked] = useState(false);
  const [bulkFileDeleteModalVisible, setBulkFileDeleteModalVisible] = useState(false);
  const [isBulkFileDeleting, setIsBulkFileDeleting] = useState(false);

  // State for document sharing
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [documentToShare, setDocumentToShare] = useState(null);
  const [selectedFileIds, setSelectedFileIds] = useState([]); // New: Selected file IDs for sharing
  const [shareRecipients, setShareRecipients] = useState([]);
  const [availableEmployees, setAvailableEmployees] = useState([]);
  const [shareEndTime, setShareEndTime] = useState("");
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [sharingDocument, setSharingDocument] = useState(false);
  const [documentShares, setDocumentShares] = useState({});
  const [viewSharesModalVisible, setViewSharesModalVisible] = useState(false);
  const [selectedDocShares, setSelectedDocShares] = useState([]);
  const [revokeShareModalVisible, setRevokeShareModalVisible] = useState(false);
  const [shareToRevoke, setShareToRevoke] = useState(null);
  const [revokeReason, setRevokeReason] = useState("");


  const [pageError, setPageError] = useState(null);
  const [selectedHeaderId, setSelectedHeaderId] = useState(null);
  const [isHoldModalOpen, setIsHoldModalOpen] = useState(false);

  const [isReleaseModalOpen, setIsReleaseModalOpen] = useState(false);
  const [holdToRelease, setHoldToRelease] = useState(null);
  const [isReleasing, setIsReleasing] = useState(false);



  const [shareDate, setShareDate] = useState("");
  const [shareTime, setShareTime] = useState("");
  // State for bulk sharing
  const [bulkShareModalVisible, setBulkShareModalVisible] = useState(false);
  const [isBulkSharing, setIsBulkSharing] = useState(false);

  // New state for tracking which documents have shares
  const [documentsWithShares, setDocumentsWithShares] = useState(new Set());

  // IDs whose shares are already loaded or loading (stops repeat API calls)
  const requestedShareIds = useRef(new Set());

  // New state to track if modal was opened from a selected document
  const [modalOpenedFromSelectedDoc, setModalOpenedFromSelectedDoc] = useState(false);

  const token = localStorage.getItem("tokenKey");
  const UserId = localStorage.getItem("id");
  const role = localStorage.getItem("role");

  // ==================== Branch / Department / Category helpers ====================
  // The approved-documents API does not send branchMaster / departmentMaster / categoryMaster.
  // So we read them from the file path  "Branch/Department/Year/Category/Version/FileName"
  // and fall back to the uploader's branch / department.
  const getPathPart = (doc, index) => {
    const filePath = doc?.documentDetails?.find((f) => f.path)?.path;
    if (!filePath) return null;
    const part = filePath.split("/")[index];
    return part ? part.replace(/_/g, " ") : null;
  };

  const getBranchName = (doc) =>
    doc?.branchMaster?.name || getPathPart(doc, 0) || doc?.employee?.branch?.name || null;

  const getDepartmentName = (doc) =>
    doc?.departmentMaster?.name || getPathPart(doc, 1) || doc?.employee?.department?.name || null;

  const getCategoryName = (doc) =>
    doc?.categoryMaster?.name || getPathPart(doc, 3) || null;

  // Get current date-time in format for datetime-local input (YYYY-MM-DDTHH:mm)
  const getCurrentDateTimeLocal = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  // Get minimum future datetime (current datetime)
  const getMinDateTime = () => {
    const now = new Date();

    // Get current date-time in ISO format (removing seconds/milliseconds)
    const isoString = now.toISOString();
    // Return format: YYYY-MM-DDTHH:mm (HTML5 datetime-local expects this)
    return isoString.substring(0, 16);
  };

  // Function to validate date-time input
  const validateDateTime = (selectedDateTime) => {
    if (!selectedDateTime) return { isValid: true, message: '' };

    const selected = new Date(selectedDateTime);
    const now = new Date();

    // If selected is in the past
    if (selected < now) {
      return {
        isValid: false,
        message: 'Cannot select past date/time'
      };
    }

    return { isValid: true, message: '' };
  };



  const getNextAvailableTime = () => {
    const now = new Date();
    let nextHour = now.getHours();
    let nextMinute = now.getMinutes();

    // Round up to next 30-minute interval
    if (nextMinute < 30) {
      nextMinute = 30;
    } else {
      nextMinute = 0;
      nextHour = nextHour + 1;
      if (nextHour >= 24) {
        nextHour = 0;
      }
    }

    return {
      hour: String(nextHour).padStart(2, '0'),
      minute: String(nextMinute).padStart(2, '0')
    };
  };
  const generateTimeOptions = () => {
    const options = [];
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    // If no date is selected or date is today, disable past times
    const isToday = !shareDate ||
      shareDate === now.toISOString().split('T')[0];

    for (let hour = 0; hour < 24; hour++) {
      for (let minute = 0; minute < 60; minute += 30) { // 30-minute intervals
        const hourStr = String(hour).padStart(2, '0');
        const minuteStr = String(minute).padStart(2, '0');
        const timeValue = `${hourStr}:${minuteStr}`;
        const displayTime = `${hourStr}:${minuteStr}`;

        let disabled = false;

        // If it's today, disable times in the past
        if (isToday) {
          if (hour < currentHour) {
            disabled = true;
          } else if (hour === currentHour && minute < currentMinute) {
            disabled = true;
          }
        }

        options.push({
          value: timeValue,
          label: displayTime,
          disabled: disabled
        });
      }
    }

    return options;
  };

  // Handle date-time change with validation
  const handleDateTimeChange = (e) => {
    const selectedValue = e.target.value;

    if (!selectedValue) {
      setShareEndTime("");
      return;
    }

    const validation = validateDateTime(selectedValue);
    if (!validation.isValid) {
      showPopup(validation.message, 'warning');
      // Set to current date-time
      setShareEndTime(getMinDateTime());
    } else {
      setShareEndTime(selectedValue);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "--";
    try {
      const date = new Date(dateString);
      const options = {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      };
      return date.toLocaleString("en-GB", options).replace(",", "");
    } catch (error) {
      return "--";
    }
  };

  const formatDateTime = (dateTimeInput) => {
    if (!dateTimeInput) return "--";

    try {
      let date;

      // Check if it's an array (from API response)
      if (Array.isArray(dateTimeInput)) {
        // Assuming format: [year, month, day, hour, minute, second, nanosecond]
        const [year, month, day, hour = 0, minute = 0, second = 0] = dateTimeInput;
        // Note: month is 1-based in API (1 = January), but Date constructor expects 0-based (0 = January)
        date = new Date(year, month - 1, day, hour, minute, second);
      } else if (typeof dateTimeInput === 'string') {
        // If it's a string, parse normally
        date = new Date(dateTimeInput);
      } else if (dateTimeInput instanceof Date) {
        // If it's already a Date object
        date = dateTimeInput;
      } else {
        return "--";
      }

      // Check if date is valid
      if (isNaN(date.getTime())) {
        return "--";
      }

      const options = {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      };
      return date.toLocaleString("en-GB", options);
    } catch (error) {
      console.error("Error formatting date:", error, dateTimeInput);
      return "--";
    }
  };

  // Calculate filtered documents
  const filteredDocuments = useMemo(() => {
    if (!documents) return [];

    const term = searchTerm.toLowerCase();

    return documents.filter((doc) =>
      // branch / department / category (taken from path) are searchable too
      [getBranchName(doc), getDepartmentName(doc), getCategoryName(doc)].some(
        (v) => v && v.toLowerCase().includes(term)
      ) ||
      Object.entries(doc).some(([key, value]) => {
        if (key === "categoryMaster" && value?.name) {
          return value.name.toLowerCase().includes(searchTerm.toLowerCase());
        }
        if (key === "employeeBy" && value) {
          return value.name?.toLowerCase().includes(searchTerm.toLowerCase());
        }
        if (key === "employee" && value) {
          return (
            value.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            value.department?.name
              ?.toLowerCase()
              .includes(searchTerm.toLowerCase()) ||
            value.branch?.name?.toLowerCase().includes(searchTerm.toLowerCase())
          );
        }
        if (key === "documentDetails" && Array.isArray(value)) {
          // Only include documents that have at least one non-deleted file
          const hasNonDeletedFiles = value.some(file => !file.isDeleted);
          if (!hasNonDeletedFiles) return false;

          return value.some((file) =>
            !file.isDeleted && file.docName.toLowerCase().includes(searchTerm.toLowerCase())
          );
        }
        if (key === "updatedOn" || key === "createdOn") {
          const date = formatDate(value).toLowerCase();
          return date.includes(searchTerm.toLowerCase());
        }
        if (key === "approvalStatus" && value) {
          return value.toLowerCase().includes(searchTerm.toLowerCase());
        }
        if (key === "title" && value) {
          return value.toLowerCase().includes(searchTerm.toLowerCase());
        }
        if (key === "subject" && value) {
          return value.toLowerCase().includes(searchTerm.toLowerCase());
        }
        if (key === "fileNo" && value) {
          return value.toLowerCase().includes(searchTerm.toLowerCase());
        }
        return false;
      })
    )
      .sort((a, b) => {
        if (a.approvalStatus !== "Pending" && b.approvalStatus === "Pending") return -1;
        if (a.approvalStatus === "Pending" && b.approvalStatus !== "Pending") return 1;
        return new Date(b.approvalStatusOn || 0) - new Date(a.approvalStatusOn || 0);
      });
  }, [documents, searchTerm]);

  // Calculate pagination values
  const paginationValues = useMemo(() => {
    const totalItems = filteredDocuments.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    const paginatedDocuments = filteredDocuments.slice(
      (currentPage - 1) * itemsPerPage,
      currentPage * itemsPerPage
    );

    return { totalItems, totalPages, paginatedDocuments };
  }, [filteredDocuments, currentPage, itemsPerPage]);

  const { totalItems, totalPages, paginatedDocuments } = paginationValues;

  const getPageNumbers = () => {
    const maxPageNumbers = 5;
    const startPage =
      Math.floor((currentPage - 1) / maxPageNumbers) * maxPageNumbers + 1;
    const endPage = Math.min(startPage + maxPageNumbers - 1, totalPages);
    return Array.from(
      { length: endPage - startPage + 1 },
      (_, i) => startPage + i
    );
  };

  useEffect(() => {
    console.log('🔍 ApprovedDoc Component - Language Status:', {
      currentLanguage,
      defaultLanguage,
      isTranslationNeeded: isTranslationNeeded(),
      translationStatus
    });
  }, [currentLanguage, defaultLanguage, translationStatus, isTranslationNeeded]);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const notificationDocId = searchParams.get('docId');

    if (notificationDocId && documents?.length > 0) {
      const highlightId = parseInt(notificationDocId);
      setHighlightedDocId(highlightId);
      const pageForDocument = findPageForDocument(highlightId);
      setCurrentPage(pageForDocument);
    }
  }, [location.search, documents, itemsPerPage]);

  const findPageForDocument = (documentId) => {
    const documentIndex = filteredDocuments.findIndex(doc => doc.id === documentId);
    if (documentIndex !== -1) {
      return Math.ceil((documentIndex + 1) / itemsPerPage);
    }
    return 1;
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  // ✅ Load shares ONLY for the rows visible on the current page.
  // Each document id is requested at most once (cached in requestedShareIds),
  // so changing page / search / refreshing the list does not repeat the calls.
  useEffect(() => {
    paginatedDocuments.forEach((doc) => {
      if (requestedShareIds.current.has(doc.id)) return;
      requestedShareIds.current.add(doc.id);
      fetchDocumentShares(doc.id);
    });
  }, [paginatedDocuments]);

  // Reset selected documents when documents change
  useEffect(() => {
    setSelectedDocuments([]);
    setSelectAllDocsChecked(false);
  }, [documents, currentPage, itemsPerPage]);

  // Update selectAllDocsChecked when paginated documents or selections change
  useEffect(() => {
    if (paginatedDocuments.length === 0) {
      setSelectAllDocsChecked(false);
      return;
    }

    const allSelected = paginatedDocuments.every(doc =>
      selectedDocuments.some(selected => selected.id === doc.id)
    );
    setSelectAllDocsChecked(allSelected);
  }, [selectedDocuments, paginatedDocuments]);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      let response;

      if (role === USER) {
        response = await apiClient.get(
          `${API_HOST}/api/documents/approved/employee/${UserId}`);
      } else if (
        role === SYSTEM_ADMIN ||
        role === BRANCH_ADMIN ||
        role === DEPARTMENT_ADMIN
      ) {
        response = await apiClient.get(`${API_HOST}/api/documents/approvedByEmp`, {
          headers: {
            employeeId: UserId,
          },
        });
      }

      const allDocuments = Array.isArray(response.data) ? response.data : [];
      // Filter to show only non-deleted documents
      const activeDocuments = allDocuments.filter(doc => !doc.isDeleted);
      setDocuments(activeDocuments);
      console.log("Fetched approved documents:", activeDocuments);
    } catch (error) {
      console.error("Error fetching documents:", error);
      setError("Failed to fetch documents. Please try again.");
      showPopup('Failed to fetch documents. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };


  const handlePlaceHoldClick = (headerId) => {
    setSelectedHeaderId(headerId);
    setIsHoldModalOpen(true);
  };

  // 3. Release Hold Click
  // 1. When the button is clicked, open the confirmation modal first
  const initiateReleaseHold = (holdId) => {
    setHoldToRelease(holdId);
    setIsReleaseModalOpen(true);
  };

  // 2. When "Release Hold" is confirmed inside the modal, call the API
  const confirmReleaseHold = async () => {
    if (!holdToRelease) return;

    setIsReleasing(true);
    try {
      await releaseLegalHold(holdToRelease);
      showPopup('Legal hold released successfully.', 'success');
      setIsReleaseModalOpen(false);
      setHoldToRelease(null);
      fetchDocuments(); // refresh list
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.error || 'Failed to release hold.';
      showPopup(msg, 'error');
    } finally {
      setIsReleasing(false);
    }
  };


  // Function to handle document selection
  const handleSelectDocument = (doc) => {
    setSelectedDocuments(prev => {
      const isSelected = prev.some(d => d.id === doc.id);
      if (isSelected) {
        return prev.filter(d => d.id !== doc.id);
      } else {
        return [...prev, doc];
      }
    });
  };

  const handleSelectAllDocuments = () => {
    if (selectAllDocsChecked) {
      // Clear all selections
      setSelectedDocuments([]);
      setSelectAllDocsChecked(false);
    } else {
      // Select all paginated documents
      setSelectedDocuments([...paginatedDocuments]);
      setSelectAllDocsChecked(true);
    }
  };

  // Function to handle bulk document delete (move all approved files in selected documents to trash)
  const handleBulkDocumentDelete = () => {
    if (selectedDocuments.length === 0) {
      showPopup('Please select at least one document to move to trash.', 'warning');
      return;
    }
    setBulkDocDeleteModalVisible(true);
  };

  const confirmBulkDocumentDelete = async () => {
    setIsBulkDocDeleting(true);

    try {
      // Get all approved files from selected documents
      const allFilesToDelete = [];
      selectedDocuments.forEach((doc) => {
        if (doc.documentDetails) {
          const approvedFiles = doc.documentDetails.filter(
            (file) => file.status === "APPROVED" && !file.isDeleted
          );
          allFilesToDelete.push(...approvedFiles);
        }
      });

      if (allFilesToDelete.length === 0) {
        showPopup('No approved files found in selected documents.', 'warning');
        setIsBulkDocDeleting(false);
        setBulkDocDeleteModalVisible(false);
        return;
      }

      // Move all approved files to trash
      const deletePromises = allFilesToDelete.map((file) =>
        apiClient.put(
          `/api/documents/delete-status/${file.id}`, // relative path
          null, // no body data
          {
            params: { isDeleted: true },
          }
        )
      );

      // Wait for all delete requests to complete
      await Promise.all(deletePromises);

      // Refresh the documents list
      fetchDocuments();

      // Clear selections
      setSelectedDocuments([]);
      setSelectAllDocsChecked(false);
      setBulkDocDeleteModalVisible(false);

      showPopup(`${allFilesToDelete.length} approved file(s) from ${selectedDocuments.length} document(s) moved to trash successfully!`, 'success');
    } catch (error) {
      console.error('Error in bulk document delete:', error);
      showPopup('Failed to move some files to trash. Please try again!', 'error');
    } finally {
      setIsBulkDocDeleting(false);
    }
  };

  // Function to handle bulk document sharing - SHARES ALL APPROVED FILES
  const handleBulkDocumentShare = () => {
    if (selectedDocuments.length === 0) {
      showPopup('Please select at least one document to share', 'warning');
      return;
    }

    // Check if all selected documents have approved files
    const documentsWithoutApprovedFiles = selectedDocuments.filter(doc => {
      const hasApprovedFiles = doc.documentDetails?.some(file =>
        file.status === "APPROVED" && !file.isDeleted
      );
      return !hasApprovedFiles;
    });

    if (documentsWithoutApprovedFiles.length > 0) {
      showPopup(`Cannot share ${documentsWithoutApprovedFiles.length} document(s) - they have no approved files.`, 'warning');
      return;
    }

    setBulkShareModalVisible(true);
    fetchDepartmentEmployees();
  };

  const confirmBulkDocumentShare = async () => {
    if (shareRecipients.length === 0) {
      showPopup('Please select at least one recipient', 'warning');
      return;
    }

    setIsBulkSharing(true);

    try {
      // Prepare bulk share request
      const bulkShareRequest = {
        documentHeaderIds: selectedDocuments.map(doc => doc.id),
        recipientIds: shareRecipients,
        endTime: shareEndTime ? new Date(shareEndTime).toISOString() : null
      };

      // Call bulk share endpoint
      const response = await apiClient.post(
        `${API_HOST}/document-share/bulk-share`,
        bulkShareRequest,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data.status === 200) {
        const shareResponse = response.data.response;

        // Show success message
        if (shareResponse.totalFilesShared > 0) {
          showPopup(`Successfully shared ${shareResponse.totalFilesShared} file across ${shareResponse.totalDocuments} document`, 'success');

          // Update share status for all shared documents
          selectedDocuments.forEach(doc => {
            setDocumentsWithShares(prev => new Set(prev).add(doc.id));

            // Refresh shares for this document
            fetchDocumentShares(doc.id);
          });
        } else {
          showPopup('No new files were shared. All files may have already been shared', 'info');
        }
      } else {
        showPopup(response.data.message || 'Failed to share documents', 'error');
      }

      // Close modal and reset
      setBulkShareModalVisible(false);
      setShareRecipients([]);
      setShareEndTime("");

      // Clear selections
      setSelectedDocuments([]);
      setSelectAllDocsChecked(false);

    } catch (error) {
      console.error('Error in bulk document share:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to process bulk sharing. Please try again.';
      showPopup(errorMessage, 'error');
    } finally {
      setIsBulkSharing(false);
    }
  };

  // Get approved file IDs from a document
  const getApprovedFileIds = (doc) => {
    if (!doc.documentDetails) return [];
    return doc.documentDetails
      .filter(file => file.status === "APPROVED" && !file.isDeleted)
      .map(file => file.id);
  };

  // Get approved files from a document
  const getApprovedFiles = (doc) => {
    if (!doc.documentDetails) return [];
    return doc.documentDetails.filter(file => file.status === "APPROVED" && !file.isDeleted);
  };

  // Function to handle file deletion (move to trash) - single file
  const handleDeleteFile = (file) => {
    setFileToDelete(file);
    setConfirmDeleteModalVisible(true);
  };

  const confirmDeleteFile = async () => {
    setIsDeleteConfirmDisabled(true);

    if (fileToDelete) {
      try {
        // Call the API to move file to trash (set isDeleted = true)
        const response = await apiClient.put(
          `/api/documents/delete-status/${fileToDelete.id}`,
          null,
          {
            params: { isDeleted: true },
            headers: {
              'Content-Type': 'application/json',
            },
          }
        );

        // Update the file in the selectedDoc documentDetails
        if (selectedDoc && selectedDoc.documentDetails) {
          const updatedDocumentDetails = selectedDoc.documentDetails.map(file =>
            file.id === fileToDelete.id ? { ...file, isDeleted: true } : file
          );

          setSelectedDoc({
            ...selectedDoc,
            documentDetails: updatedDocumentDetails
          });

          // Remove from selected files if present
          setSelectedFiles(prev => prev.filter(f => f.id !== fileToDelete.id));
          setSelectedFileIds(prev => prev.filter(id => id !== fileToDelete.id));
        }

        // Also update the document in the main documents list
        const updatedDocuments = documents.map(doc => {
          if (doc.id === selectedDoc?.id && doc.documentDetails) {
            const updatedDocDetails = doc.documentDetails.map(file =>
              file.id === fileToDelete.id ? { ...file, isDeleted: true } : file
            );

            // Check if all files in this document are deleted
            const allFilesDeleted = updatedDocDetails.every(file => file.isDeleted === true);

            return {
              ...doc,
              documentDetails: updatedDocDetails,
              isDeleted: allFilesDeleted
            };
          }
          return doc;
        }).filter(doc => !doc.isDeleted);

        setDocuments(updatedDocuments);

        setConfirmDeleteModalVisible(false);
        setFileToDelete(null);
        setIsDeleteConfirmDisabled(false);

        showPopup('File moved to trash successfully', 'success');
      } catch (error) {
        console.error('Error deleting file:', error.response ? error.response.data : error.message);
        showPopup('Failed to move file to trash. Please try again', 'error');
        setIsDeleteConfirmDisabled(false);
      }
    }
  };

  // Bulk file delete functions (inside modal)
  const handleSelectAllFiles = () => {
    if (!selectedDoc) return;

    const currentFilteredFiles = getCurrentFilteredFiles();

    if (selectAllFilesChecked) {
      // Clear all selections
      setSelectedFiles([]);
      setSelectedFileIds([]);
      setSelectAllFilesChecked(false);
    } else {
      // Select all filtered files that are APPROVED
      const approvedFiles = currentFilteredFiles.filter(file => file.status === "APPROVED");
      setSelectedFiles([...approvedFiles]);
      setSelectedFileIds(approvedFiles.map(file => file.id));
      setSelectAllFilesChecked(true);
    }
  };

  const handleSelectFile = (file) => {
    // Only allow selection of APPROVED files
    if (file.status !== "APPROVED") {
      showPopup('Only APPROVED files can be moved to trash', 'warning');
      return;
    }

    setSelectedFiles(prev => {
      const isSelected = prev.some(f => f.id === file.id);
      if (isSelected) {
        const newFiles = prev.filter(f => f.id !== file.id);
        setSelectedFileIds(newFiles.map(f => f.id));
        return newFiles;
      } else {
        const newFiles = [...prev, file];
        setSelectedFileIds(newFiles.map(f => f.id));
        return newFiles;
      }
    });
  };

  const handleBulkFileDelete = () => {
    if (selectedFiles.length === 0) {
      showPopup('Please select at least one file to move to trash', 'warning');
      return;
    }
    setBulkFileDeleteModalVisible(true);
  };

  const confirmBulkFileDelete = async () => {
    setIsBulkFileDeleting(true);

    try {
      // Move selected files to trash
      const deletePromises = selectedFiles.map((file) =>
        apiClient.put(
          `/api/documents/delete-status/${file.id}`, // relative path
          null, // no body data
          {
            params: { isDeleted: true },
          }
        )
      );

      // Wait for all delete requests to complete
      await Promise.all(deletePromises);

      // Refresh the documents list
      fetchDocuments();

      // Update selectedDoc if modal is open
      if (selectedDoc) {
        const updatedDocumentDetails = selectedDoc.documentDetails.map((file) =>
          selectedFiles.some((selected) => selected.id === file.id)
            ? { ...file, isDeleted: true }
            : file
        );

        setSelectedDoc({
          ...selectedDoc,
          documentDetails: updatedDocumentDetails,
        });
      }

      // Clear selections
      setSelectedFiles([]);
      setSelectedFileIds([]);
      setSelectAllFilesChecked(false);
      setBulkFileDeleteModalVisible(false);

      showPopup(`${selectedFiles.length} file moved to trash successfully`, 'success');
    } catch (error) {
      console.error('Error in bulk file delete:', error);
      showPopup('Failed to move some files to trash. Please try again', 'error');
    } finally {
      setIsBulkFileDeleting(false);
    }
  };

  const getCurrentFilteredFiles = () => {
    if (!selectedDoc || !Array.isArray(selectedDoc.documentDetails)) return [];

    // Filter to show only non-deleted files
    return selectedDoc.documentDetails.filter((file) => {
      if (file.isDeleted) return false;

      const name = file.docName.toLowerCase();
      const version = String(file.version).toLowerCase();
      const term = searchFileTerm.toLowerCase();
      return name.includes(term) || version.includes(term);
    });
  };

  // Update selectAllFilesChecked when filtered files or selections change
  useEffect(() => {
    if (!selectedDoc) return;

    const currentFilteredFiles = getCurrentFilteredFiles();
    if (currentFilteredFiles.length === 0) {
      setSelectAllFilesChecked(false);
      return;
    }

    const approvedFiles = currentFilteredFiles.filter(file => file.status === "APPROVED");
    if (approvedFiles.length === 0) {
      setSelectAllFilesChecked(false);
      return;
    }

    const allSelected = approvedFiles.every(file =>
      selectedFiles.some(selected => selected.id === file.id)
    );
    setSelectAllFilesChecked(allSelected);
  }, [selectedFiles, selectedDoc, searchFileTerm]);

  const showPopup = (message, type = 'info') => {
    setPopupMessage({
      message,
      type,
      onClose: () => {
        setPopupMessage(null);
      }
    });
  };

  // When modal opens with selected document, check if it was selected in table
  useEffect(() => {
    if (selectedDoc) {
      setLoadingFiles(true);
      setTimeout(() => {
        setLoadingFiles(false);
      }, 300);

      // Check if this document is in the selectedDocuments list
      const isSelectedInTable = selectedDocuments.some(doc => doc.id === selectedDoc.id);

      if (isSelectedInTable || modalOpenedFromSelectedDoc) {
        // If document is selected in table OR modal was opened from selected doc, auto-select approved files for sharing
        const approvedFileIds = getApprovedFileIds(selectedDoc);
        setSelectedFileIds(approvedFileIds);
      } else {
        // Otherwise, don't auto-select files for sharing
        setSelectedFileIds([]);
      }
    }
  }, [selectedDoc]);

  const openFile = async (file) => {
    try {
      setOpeningFiles(true);

      const encodedPath = file.path
        .split("/")
        .map(encodeURIComponent)
        .join("/");

      const fileUrl = `${API_HOST}/api/documents/download/${encodedPath}?action=view`;

      const response = await apiClient.get(fileUrl, {
        responseType: "blob",
      });

      const blob = new Blob([response.data], { type: response.headers["content-type"] });
      const url = URL.createObjectURL(blob);

      setBlobUrl(url);
      setContentType(response.headers["content-type"]);
      setSearchFileTerm("");
      setIsModalOpen(true);
    } catch (error) {
      let errorMessage = "Failed to fetch or preview the file.";

      if (error.response) {
        const data = error.response.data;

        // If it's a Blob (common with responseType: 'blob'), read it as text
        if (data instanceof Blob) {
          try {
            const text = await data.text();           // read blob as text
            const json = JSON.parse(text);            // parse JSON
            errorMessage = json.message || `Error: ${error.response.status}`;
          } catch (e) {
            errorMessage = `Error: ${error.response.status}`;
          }
        } else if (typeof data === "object") {
          errorMessage = data.message || `Error: ${error.response.status}`;
        } else {
          errorMessage = `Error: ${error.response.status}`;
        }
      } else if (error.request) {
        errorMessage = "No response from server";
      } else {
        errorMessage = error.message;
      }

      showPopup(errorMessage, "error");
      console.error("Error fetching file:", errorMessage);
    } finally {
      setOpeningFiles(false);
    }
  };

  const handleDownload = async (file, action = "download") => {
    if (!selectedDoc) return;

    try {
      // Use the stored file path (same as openFile) - the document header
      // does not contain branch / department / category objects.
      const encodedPath = file.path
        .split("/")
        .map(encodeURIComponent)
        .join("/");

      const fileUrl = `${API_HOST}/api/documents/download/${encodedPath}?action=${action}`;

      const response = await apiClient.get(fileUrl, {
        responseType: "blob",
      });

      // Create a blob from the response
      const blob = new Blob([response.data], { type: response.headers["content-type"] });
      const link = document.createElement("a");
      link.href = window.URL.createObjectURL(blob);

      if (action === "view") {
        window.open(link.href, "_blank");
      } else {
        link.download = file.docName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }

      URL.revokeObjectURL(link.href);
    } catch (error) {
      let msg = "Something went wrong";

      if (error.response) {
        const data = error.response.data;

        // If server returned a blob (like JSON error), read it as text
        if (data instanceof Blob) {
          try {
            const text = await data.text();       // read blob as text
            const json = JSON.parse(text);        // parse JSON
            msg = json.message || `Error: ${error.response.status}`;
          } catch (e) {
            // fallback if parsing fails
            msg = `Error: ${error.response.status}`;
          }
        } else if (typeof data === "object") {
          msg = data.message || `Error: ${error.response.status}`;
        } else {
          msg = `Error: ${error.response.status}`;
        }
      } else if (error.request) {
        msg = "No response from server";
      } else {
        msg = error.message;
      }

      showPopup(msg, "error");
    }
  };

  const filteredDocFiles = useMemo(() => {
    return getCurrentFilteredFiles();
  }, [selectedDoc, searchFileTerm]);


  // const handleEdit = (docId) => {
  //   const data = documents.find((item) => item.id === docId);
  //   console.log("Editing document:", data);
  //   navigate("/all-documents", { state: data });
  // };

  const handleEdit = async (docId) => {
    try {
      const response = await apiClient.get(`${API_HOST}/api/documents/findBy/${docId}`);
      const latestData = response.data;

      console.log("Fetched latest document:", latestData);

      navigate("/all-documents", { state: latestData });
    } catch (error) {
      console.error("Failed to fetch document:", error);
    }
  };

  const fetchQRCode = async (documentId) => {
    try {

      const apiUrl = `/api/documents/documents/download/qr/${documentId}`;

      const response = await apiClient.get(apiUrl, { responseType: "blob" });

      const qrCodeBlob = response.data;

      if (!qrCodeBlob.type.includes("image/png")) {
        throw new Error("Received data is not a valid image");
      }

      const qrCodeUrl = window.URL.createObjectURL(qrCodeBlob);
      setQrCodeUrl(qrCodeUrl);
    } catch (error) {
      setError("Error displaying QR Code: " + error.message);
    }
  };


  const downloadQRCode = async () => {
    try {
      const response = await apiClient.get(
        `/api/documents/documents/download/qr/${selectedDoc.id}`,
        { responseType: "blob" }
      );

      const qrCodeUrl = window.URL.createObjectURL(response.data);

      const link = document.createElement("a");
      link.href = qrCodeUrl;
      link.download = `QR_Code_${selectedDoc.id}.png`;
      link.click();

      window.URL.revokeObjectURL(qrCodeUrl);

    } catch (error) {
      console.error(error);
    }
  };

  const handlePrintReport = async (id) => {
    if (!id) return;

    try {
      const response = await fetch(`http://localhost:8443/api/reports/document/${id}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/pdf",
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error("Failed to download PDF");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));

      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `document_${id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error downloading PDF:", error);
      showPopup('Error printing report: ' + error.message, 'error');
    }
  };

  const fetchFilesType = async () => {
    try {
      const response = await apiClient.get(`${FILETYPE_API}/getAllActive`);
      setFilesType(response?.data?.response ?? []);
    } catch (error) {
      console.error('Error fetching Files Types:', error);
      setFilesType([]);
    }
  };

  const viewfiletype = () => {
    fetchFilesType();
    setViewFileTypeModel(true);
  };

  const handlecloseFileType = () => {
    setViewFileTypeModel(false);
  };

  const filteredFiles = (filesType ?? []).filter((file) =>
    file.filetype?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    file.extension?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openModal = (doc, fromSelectedDoc = false) => {
    setSelectedDoc(doc);
    setIsOpen(true);
    setModalOpenedFromSelectedDoc(fromSelectedDoc);
    fetchQRCode(doc.id);
    fetchDocumentShares(doc.id);
  };

  const closeModal = () => {
    setIsOpen(false);
    setSelectedDoc(null);
    setQrCodeUrl(null);
    setSelectedFiles([]);
    setSelectedFileIds([]);
    setSelectAllFilesChecked(false);
    setModalOpenedFromSelectedDoc(false);
  };

  // ==================== Document Sharing Functions ====================

  const fetchDepartmentEmployees = async () => {
    try {
      setLoadingEmployees(true);

      // Call the API endpoint that returns employees in current user's branch and department
      const response = await apiClient.get(`${API_HOST}/employee/current/branch-department`);

      // Based on your response, the data is in response.data.response
      const employees = response?.data?.response || [];

      if (!Array.isArray(employees)) {
        console.error('Invalid response format:', response.data);
        showPopup('Invalid response format from server', 'error');
        setAvailableEmployees([]);
        return;
      }

      // ✅ Filter out current user & inactive employees
      const filteredEmployees = employees.filter(emp =>
        emp.id !== parseInt(UserId) && emp.active === true
      );

      setAvailableEmployees(filteredEmployees);

    } catch (error) {
      console.error('Error fetching department employees:', error);

      let errorMessage = 'Failed to load department employees';
      if (error.response?.status === 404) {
        errorMessage = 'API endpoint not found. Please check the URL.';
      } else if (error.response?.status === 401) {
        errorMessage = 'Authentication failed. Please login again.';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }

      showPopup(errorMessage, 'error');
      setAvailableEmployees([]);
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleShareDocument = (doc) => {
    setDocumentToShare(doc);
    setShareModalVisible(true);
    setShareRecipients([]);
    setShareEndTime("");

    // Auto-select all approved file IDs for this document
    const approvedFileIds = getApprovedFileIds(doc);
    setSelectedFileIds(approvedFileIds);

    fetchDepartmentEmployees();
  };

  const handleShareSubmit = async () => {
    if (!documentToShare || shareRecipients.length === 0) {
      showPopup('Please select at least one recipient', 'warning');
      return;
    }

    if (selectedFileIds.length === 0) {
      showPopup('No files selected to share', 'warning');
      return;
    }

    setSharingDocument(true);

    try {
      // Prepare share request - sending specific file IDs
      const shareRequest = {
        documentHeaderId: documentToShare.id,
        documentDetailIds: selectedFileIds, // Send the selected file IDs
        recipientIds: shareRecipients,
        endTime: shareEndTime ? new Date(shareEndTime).toISOString() : null
      };

      const response = await apiClient.post(
        `${API_HOST}/document-share/share`,
        shareRequest,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data.status === 200) {
        const shareResponse = response.data.response;

        // Update share status for this document
        setDocumentsWithShares(prev => new Set(prev).add(documentToShare.id));

        // Refresh shares for this document
        fetchDocumentShares(documentToShare.id);

        // Show success message
        if (shareResponse.totalFilesShared > 0) {
          showPopup(`Successfully shared ${shareResponse.totalFilesShared} file(s)!`, 'success');
        } else {
          showPopup('Document shared successfully!', 'success');
        }

        setShareModalVisible(false);
        setDocumentToShare(null);
        setShareRecipients([]);
        setShareEndTime("");
        setSelectedFileIds([]);
      } else {
        showPopup(response.data.message || 'Failed to share document', 'error');
      }
    } catch (error) {
      console.error('Error sharing document:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to share document. Please try again.';
      showPopup(errorMessage, 'error');
    } finally {
      setSharingDocument(false);
    }
  };

  const fetchDocumentShares = async (documentHeaderId) => {
    try {
      const response = await apiClient.get(`${API_HOST}/document-share/document/${documentHeaderId}/shares`);

      const shares = response.data || [];

      // Update document shares state
      setDocumentShares(prev => ({
        ...prev,
        [documentHeaderId]: shares
      }));

      // Update documents with shares set
      if (shares.length > 0) {
        setDocumentsWithShares(prev => new Set(prev).add(documentHeaderId));
      } else {
        setDocumentsWithShares(prev => {
          const newSet = new Set(prev);
          newSet.delete(documentHeaderId);
          return newSet;
        });
      }

      return shares;
    } catch (error) {
      requestedShareIds.current.delete(documentHeaderId); // allow retry later
      console.error('Error fetching document shares:', error);
      return [];
    }
  };

  const handleViewShares = (doc) => {
    const shares = documentShares[doc.id] || [];
    setSelectedDocShares(shares);
    setViewSharesModalVisible(true);
  };

  const handleRevokeShare = (share) => {
    setShareToRevoke(share);
    setRevokeReason("");
    setRevokeShareModalVisible(true);
  };

  const confirmRevokeShare = async () => {
    if (!shareToRevoke) return;

    try {
      const revokeRequest = {
        shareId: shareToRevoke.id,
        reason: revokeReason
      };

      const response = await apiClient.post(
        `${API_HOST}/document-share/revoke`,
        revokeRequest,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data.status === 200) {
        showPopup('Share revoked successfully!', 'success');
        setRevokeShareModalVisible(false);
        setShareToRevoke(null);
        setRevokeReason("");

        // Refresh shares for the document
        if (selectedDoc) {
          fetchDocumentShares(selectedDoc.id);
        }

        // Update view shares modal if open
        if (viewSharesModalVisible) {
          setSelectedDocShares(prev => prev.filter(share => share.id !== shareToRevoke.id));
        }

        // Update documents with shares set
        const documentId = shareToRevoke.documentHeaderId || (selectedDoc?.id);
        if (documentId) {
          // Check if document still has shares
          const currentShares = documentShares[documentId] || [];
          const remainingShares = currentShares.filter(s => s.id !== shareToRevoke.id);

          if (remainingShares.length === 0) {
            setDocumentsWithShares(prev => {
              const newSet = new Set(prev);
              newSet.delete(documentId);
              return newSet;
            });
          }
        }
      } else {
        showPopup(response.data.message || 'Failed to revoke share', 'error');
      }
    } catch (error) {
      console.error('Error revoking share:', error);
      showPopup('Failed to revoke share. Please try again.', 'error');
    }
  };

  // ================= 🆕 COPY / PASTE (new code only, nothing above is changed) =================
  const canMove = role === SYSTEM_ADMIN || role === BRANCH_ADMIN;

  useEffect(() => subscribeClipboard(() => setClipboardState(getClipboard())), []);

  const putOnClipboard = (mode, allDocs) => {
    if (!allDocs || allDocs.length === 0) return;
    if (mode === "MOVE" && !canMove) {
      showPopup("Only an admin or branch admin can move records.", "warning");
      return;
    }
    // 🆕 archived records cannot be copied or moved
    const archived = allDocs.filter(isArchivedDoc);
    const docs = allDocs.filter((d) => !isArchivedDoc(d));
    if (archived.length > 0) {
      showPopup(archivedNotice(archived), "warning");
      if (docs.length === 0) return;
    }
    setClipboard({
      mode,
      kind: "RECORDS",
      ids: docs.map((d) => d.id),
      label: docs.length === 1 ? `"${docs[0].title}"` : `${docs.length} records`,
    });
    if (archived.length === 0) {
      showPopup(
        mode === "MOVE"
          ? `${docs.length} record(s) cut. Open the destination page and choose Paste.`
          : `${docs.length} record(s) copied. Choose Paste here to place them.`,
        "success"
      );
    }
  };

  const putFolderOnClipboard = (doc) => {
    // Folder copy needs the category id, which is only available when the
    // API sends categoryMaster. If it is missing, tell the user.
    if (!doc?.categoryMaster?.id) {
      showPopup("This record has no category (folder).", "warning");
      return;
    }
    setClipboard({
      mode: "COPY",
      kind: "FOLDER",
      folder: {
        categoryId: doc.categoryMaster.id,
        categoryName: doc.categoryMaster.name,
        branchId: doc.branchMaster?.id || null,
        departmentId: doc.departmentMaster?.id || null,
      },
      label: `folder "${doc.categoryMaster.name}" (all approved records)`,
    });
    showPopup("Folder copied. Choose Paste here to place a copy of every record in it.", "success");
  };

  const openPaste = () => {
    if (!clipboard) {
      showPopup("Nothing copied yet.", "warning");
      return;
    }
    setPasteOpen(true);
  };

  const onPasteDone = (result) => {
    if (result.mode === "MOVE") clearClipboard(); // a cut can only be pasted once
    fetchDocuments();
    showPopup(result.summary, result.failedCount > 0 ? "warning" : "success");
  };

  const onRowContextMenu = (e, doc) => {
    e.preventDefault();
    if (!selectedDocuments.some((d) => d.id === doc.id)) setSelectedDocuments([doc]);
    setCtxMenu({ x: e.clientX, y: e.clientY, doc });
  };

  const ctxTargets = (doc) =>
    selectedDocuments.some((d) => d.id === doc.id) ? selectedDocuments : [doc];

  // Ctrl+C / Ctrl+X / Ctrl+V (ignored while typing or while a window is open)
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const tag = (e.target?.tagName || "").toLowerCase();
      if (["input", "textarea", "select"].includes(tag) || e.target?.isContentEditable) return;
      if (pasteOpen || isOpen || isModalOpen) return;
      const key = e.key.toLowerCase();
      if (key === "c" || key === "x") {
        if (window.getSelection && window.getSelection().toString()) return; // normal text copy
        if (selectedDocuments.length === 0) return;
        e.preventDefault();
        putOnClipboard(key === "x" ? "MOVE" : "COPY", selectedDocuments);
      } else if (key === "v" && clipboard) {
        e.preventDefault();
        setPasteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  // 🆕 favorites + classifications (private to each user)
  const fav = useFavorites({ showPopup });
  // ================= end of 🆕 COPY / PASTE =================

  if (loading) {
    return <LoadingComponent />;
  }

  return (
    <div className="px-1">
      <h1 className="text-xl mb-4 font-semibold">
        <AutoTranslate>Approved Documents</AutoTranslate>
      </h1>

      {popupMessage && (
        <Popup
          message={popupMessage.message}
          type={popupMessage.type}
          onClose={popupMessage.onClose}
        />
      )}

      {fav.overlays /* 🆕 classify window */}
      {/* 🆕 right-click menu + paste window */}
      {ctxMenu && (
        <DocContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          onClose={() => setCtxMenu(null)}
          items={[
            { label: `Copy (${ctxTargets(ctxMenu.doc).length})`, onClick: () => putOnClipboard("COPY", ctxTargets(ctxMenu.doc)) },
            ...(canMove ? [{ label: `Cut (${ctxTargets(ctxMenu.doc).length})`, onClick: () => putOnClipboard("MOVE", ctxTargets(ctxMenu.doc)) }] : []),
            { label: "Paste here…", onClick: openPaste, disabled: !clipboard },
            { separator: true },
            { label: `Copy whole folder: ${getCategoryName(ctxMenu.doc) || "-"}`, onClick: () => putFolderOnClipboard(ctxMenu.doc), disabled: !ctxMenu.doc.categoryMaster },
          ]}
        />
      )}
      <PasteDialog
        open={pasteOpen}
        clipboard={clipboard}
        onClose={() => setPasteOpen(false)}
        onDone={onPasteDone}
      />

      <div className="card">

        {error && <div className="text-red-500 mb-4">{error}</div>}

        <div className="grid grid-col-4 mb-4">
          <div className="form-group">
            <label htmlFor="itemsPerPage">
              <AutoTranslate>Show:</AutoTranslate>
            </label>
            <select
              id="itemsPerPage"
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
            >
              {[5, 10, 15, 20].map((num) => (
                <option key={num} value={num}>
                  {num}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="searchId">
              <AutoTranslate>Search</AutoTranslate>
            </label>
            <input
              type="text"
              id="searchId"
              placeholder="Search..."
              className="searchIcon"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {/* <MagnifyingGlassIcon className="text-white bg-blue-500 rounded-r-lg h-8 w-8 border p-1.5" /> */}
          </div>
        </div>

        {/* 🆕 Clipboard bar: shows what was copied / cut and lets the user paste */}
        {clipboard && (
          <div className="mb-3 p-3 rounded-lg flex items-center justify-between"
            style={{ background: "#fffbeb", border: "1px solid #fde68a" }}>
            <span style={{ fontSize: 14, color: "#92400e" }}>
              📋 <strong>{clipboard.mode === "MOVE" ? "Cut" : "Copied"}:</strong> {clipboard.label}
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={openPaste}
                style={{ background: "#4f46e5", color: "#fff", border: "none", borderRadius: 6, padding: "0 14px", height: 32, width: "auto", cursor: "pointer", fontSize: 13, whiteSpace: "nowrap" }}>
                <AutoTranslate>Paste here…</AutoTranslate>
              </button>
              <button type="button" onClick={clearClipboard}
                style={{ background: "#64748b", color: "#fff", border: "none", borderRadius: 6, padding: "0 14px", height: 32, width: "auto", cursor: "pointer", fontSize: 13, whiteSpace: "nowrap" }}>
                <AutoTranslate>Clear</AutoTranslate>
              </button>
            </div>
          </div>
        )}

        {/* Bulk Action Bar - NOW WITH SHARE BUTTON */}
        {selectedDocuments.length > 0 && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between">
            <div className="flex items-center">
              <CheckIcon className="h-5 w-5 text-blue-600 mr-2" />
              <span className="text-blue-700">
                <AutoTranslate>{selectedDocuments.length} document(s) selected</AutoTranslate>
              </span>
            </div>
            <div className="flex gap-2">
              {/* 🆕 Copy / Cut */}
              <button type="button" onClick={() => putOnClipboard("COPY", selectedDocuments)}
                style={{ background: "#0f766e", color: "#fff", border: "none", borderRadius: 8, padding: "0 16px", height: 40, width: "auto", cursor: "pointer", whiteSpace: "nowrap" }}>
                <AutoTranslate>Copy</AutoTranslate>
              </button>
              {canMove && (
                <button type="button" onClick={() => putOnClipboard("MOVE", selectedDocuments)}
                  style={{ background: "#b45309", color: "#fff", border: "none", borderRadius: 8, padding: "0 16px", height: 40, width: "auto", cursor: "pointer", whiteSpace: "nowrap" }}>
                  <AutoTranslate>Cut</AutoTranslate>
                </button>
              )}
              <button
                onClick={handleBulkDocumentShare}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors duration-200"
                disabled={isBulkSharing}
              >
                <ShareIcon className="h-4 w-4" />
                {isBulkSharing ? (
                  <AutoTranslate>Sharing...</AutoTranslate>
                ) : (
                  <AutoTranslate>Share Selected</AutoTranslate>
                )}
              </button>
              <button
                onClick={handleBulkDocumentDelete}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors duration-200"
                disabled={isBulkDocDeleting}
              >
                <TrashIcon className="h-4 w-4" />
                {isBulkDocDeleting ? (
                  <AutoTranslate>Processing...</AutoTranslate>
                ) : (
                  <AutoTranslate>Move Selected to Trash</AutoTranslate>
                )}
              </button>
            </div>
          </div>
        )}

        {fav.toolbar /* 🆕 */}
        <div className="table-wrapper">
          <table className="">
            <thead>
              <tr>
                <th className="text-center">
                  <input
                    type="checkbox"
                    checked={selectAllDocsChecked}
                    onChange={handleSelectAllDocuments}
                    className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                    title="Select all documents"
                  />
                </th>
                <th className="text-center">{/* 🆕 */}{fav.headCell}</th>

                <th className="text-center">
                  <AutoTranslate>SN</AutoTranslate>
                </th>
                <th>
                  <AutoTranslate>File No</AutoTranslate>
                </th>
                <th>
                  <AutoTranslate>Title</AutoTranslate>
                </th>
                <th>
                  <AutoTranslate>Subject</AutoTranslate>
                </th>
                <th>
                  <AutoTranslate>Branch</AutoTranslate>
                </th>
                <th>
                  <AutoTranslate>Department</AutoTranslate>
                </th>
                <th>
                  <AutoTranslate>Category</AutoTranslate>
                </th>
                <th className="text-center">
                  <AutoTranslate>No. Of Attached Files</AutoTranslate>
                </th>
                {role === USER && (
                  <th>
                    <AutoTranslate>Edit</AutoTranslate>
                  </th>)}

                <th className="text-center">
                  <AutoTranslate>View</AutoTranslate>
                </th>
                <th className="text-center">
                  <AutoTranslate>Share</AutoTranslate>
                </th>
                <th className="text-center">
                  <AutoTranslate>Trash</AutoTranslate>
                </th>
                <th className="text-center">
                  <AutoTranslate>Legal Hold</AutoTranslate>
                </th>

              </tr>
            </thead>

            <tbody>
              {paginatedDocuments.length > 0 ? (
                paginatedDocuments.map((doc, index) => {
                  const isSelected = selectedDocuments.some(d => d.id === doc.id);
                  const hasShares = documentsWithShares.has(doc.id);
                  const hasApprovedFiles = doc.documentDetails?.some(file =>
                    file.status === "APPROVED" && !file.isDeleted
                  );

                  return (
                    <tr
                      key={doc.id}
                      onContextMenu={(e) => onRowContextMenu(e, doc)} /* 🆕 right-click menu */
                      className={
                        doc.id === highlightedDocId
                          ? 'bg-yellow-100'
                          : isSelected
                            ? 'bg-blue-50'
                            : ''
                      }
                    >
                      <td className="text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectDocument(doc)}
                          className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="text-center">{/* 🆕 */}{fav.cell(doc)}</td>

                      <td className="text-center">
                        {(currentPage - 1) * itemsPerPage + index + 1}
                      </td>

                      <td>{doc.fileNo || "N/A"}</td>
                      <td>{doc.title || "N/A"}</td>
                      <td>{doc.subject || "N/A"}</td>

                      <td>{getBranchName(doc) || "N/A"}</td>
                      <td>{getDepartmentName(doc) || "N/A"}</td>

                      <td>
                        {getCategoryName(doc) || <AutoTranslate>No Category</AutoTranslate>}
                      </td>

                      <td className="text-center">
                        {doc.documentDetails?.length || 0}
                      </td>

                      {role === USER && (
                        <td>
                          <button onClick={() => handleEdit(doc.id)}>
                            <PencilIcon className="h-6 w-6 text-white bg-yellow-400 rounded-xl p-1" />
                          </button>
                        </td>
                      )}

                      {/* View Button Column */}
                      <td className="text-center">
                        <div className="btn-center">
                          <button
                            className="viewBtn"
                            onClick={() => openModal(doc, isSelected)}
                            title={`View details for ${doc.title || "this document"}`}
                          >
                            {/* <EyeIcon className="h-5 w-5" /> */}
                            <MdRemoveRedEye />
                          </button>
                        </div>
                      </td>

                      {/* Share Button Column */}
                      <td className="text-center">
                        <div className="btn-center">
                          <button
                            onClick={() => {
                              // Open modal first, then open share modal
                              openModal(doc, true);
                              // Set a timeout to open share modal after document modal opens
                              setTimeout(() => {
                                handleShareDocument(doc);
                              }, 100);
                            }}
                            title="Share document within department"
                            className={`shareBtn ${hasApprovedFiles ? '' : 'cursor-not-allowed'}`}
                            disabled={!hasApprovedFiles}>
                            <ShareIcon />
                          </button>
                          {hasShares && (
                            <button
                              onClick={() => handleViewShares(doc)}
                              title="View shared access"
                              className="viewAccessBtn"
                            >
                              <UserGroupIcon />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Trash Button Column */}
                      <td className="text-center">
                        <div className="btn-center">
                          <button
                            onClick={() => {
                              // For single document, add it to selection and show bulk delete modal
                              setSelectedDocuments([doc]);
                              setBulkDocDeleteModalVisible(true);
                            }}
                            title="Move to trash"
                            className={`delBtn ${hasApprovedFiles ? '' : 'cursor-not-allowed'}`}
                            disabled={!hasApprovedFiles}>
                            <TrashIcon />
                          </button>
                        </div>
                      </td>

                      <td className="text-center">
                        {doc.hasActiveLegalHold ? (
                          <button
                            title="Release Legal Hold"
                            onClick={() => initiateReleaseHold(doc.legalHoldId)}
                            style={{
                              background: '#d32f2f',
                              color: '#fff',
                              padding: '6px 12px',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer'
                            }}
                          >
                            <LuLockOpen />
                          </button>
                        ) : (
                          <button
                            title="Place Legal Hold"
                            onClick={() => handlePlaceHoldClick(doc.id)}
                            style={{
                              background: '#17426f',
                              color: '#fff',
                              padding: '6px 12px',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer'
                            }}
                          >
                            <LuFileLock />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={15} className="text-center">
                    <AutoTranslate>No data found.</AutoTranslate>
                  </td>
                </tr>
              )}
            </tbody>

          </table>
        </div>
        {/* Pagination Controls */}
        <div className="paginationWp">
          <div className="items">
            <div className="paginationText">
              <span className="text-sm text-gray-700">
                <AutoTranslate>
                  {`Showing ${totalItems > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0
                    } to ${Math.min(currentPage * itemsPerPage, totalItems)} of ${totalItems} entries.`}
                </AutoTranslate>
              </span>
              {/* Page Count Info */}
              <span className="text-sm text-gray-700 mx-2">
                (<AutoTranslate>Pages</AutoTranslate> {totalPages})
              </span>
            </div>
          </div>
          <div className="items">
            <div className="paginationBtn">
              {/* Previous Button */}
              <button title={`${currentPage === 1 || totalPages === 0 ? "End" : "Previous"}`}
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1 || totalPages === 0}
                className={`${currentPage === 1 || totalPages === 0 ? "cursor-not-allowed" : ""}`}
              >
                {/* <ArrowLeftIcon className="inline h-4 w-4 mr-2 mb-1" /> */}
                {/* <AutoTranslate>Previous</AutoTranslate> */}
                <IoIosArrowBack />
              </button>

              {/* Page Number Buttons */}
              {totalPages > 0 && getPageNumbers().map((page) => (
                <button key={page} onClick={() => setCurrentPage(page)} className={`${currentPage === page ? "active" : ""}`}>
                  {page}
                </button>
              ))}

              {/* Next Button */}
              <button title={`${currentPage === totalPages || totalPages === 0 ? "End" : "Next"}`}
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages || totalPages === 0}
                className={`${currentPage === totalPages || totalPages === 0 ? "cursor-not-allowed" : ""}`}
              >
                {/* <AutoTranslate>Next</AutoTranslate> */}
                {/* <ArrowRightIcon className="inline h-4 w-4 ml-2 mb-1" /> */}
                <IoIosArrowForward />
              </button>
            </div>
          </div>

        </div>

        <FilePreviewModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onDownload={(file, action = "download") => handleDownload(file, action)}
          fileType={contentType}
          fileUrl={blobUrl}
          fileName={selectedDocFile?.docName}
          fileData={selectedDocFile}
        />

      </div>

      {/* Document Details Modal */}
      {isOpen && selectedDoc && (
        <div className="overlayModal">
          <div className="document-modal">
            {/* Header */}
            <div className="modal-header">
              <div className="modal-title">
                <div className="bg-indigo-600 text-white rounded-lg p-1">
                  <span className="text-lg font-bold">D</span>
                  <span className="text-lg font-bold">MS</span>
                </div>
                <h2>
                  <AutoTranslate>Document Details</AutoTranslate>
                </h2>
              </div>
              {/* Auto-selection Notification Banner */}
              {(selectedFileIds.length > 0 && (modalOpenedFromSelectedDoc || selectedDocuments.some(d => d.id === selectedDoc.id))) && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <div className="flex items-center">
                    <CheckIcon className="h-5 w-5 text-blue-600 mr-2" />
                    <span className="text-blue-700 font-medium">
                      <AutoTranslate>{selectedFileIds.length} approved file(s) auto-selected for sharing</AutoTranslate>
                    </span>
                  </div>
                  <p className="text-sm text-blue-600 mt-1">
                    <AutoTranslate>All approved files are selected because this document was selected in the table.</AutoTranslate>
                  </p>
                </div>
              )}
              <div className="headerRight">
                {/* 🆕 Publish to Operators (ADMIN only) */}
                {role === SYSTEM_ADMIN && (
                  <span className="no-print">
                    <PublishToOperatorsButton
                      headerId={selectedDoc?.id}
                      published={!!selectedDoc?.operatorManual}
                      onMessage={showPopup}
                    />
                  </span>
                )}
                <button
                  onClick={() => handlePrintReport(selectedDoc?.id)}
                  className="printBtn"
                  title="Print">
                  <PrinterIcon className="h-5 w-5" />
                </button>
                <button
                  onClick={closeModal}
                  className="closeBtn"
                  title="Close"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal body Content */}
            <div className="modal-body">
              <div className="bodyScroller print:overflow-visible print:max-h-none">

                <div className="top-section">
                  <div className="info-card">
                    <div className="info-grid">
                      {[
                        { label: "Branch", value: getBranchName(selectedDoc) },
                        { label: "Department", value: getDepartmentName(selectedDoc) },
                        { label: "File No.", value: selectedDoc?.fileNo },
                        { label: "Title", value: selectedDoc?.title },
                        { label: "Subject", value: selectedDoc?.subject },
                        { label: "Category", value: getCategoryName(selectedDoc) || <AutoTranslate>No Category</AutoTranslate> },
                        { label: "Upload By", value: selectedDoc?.employee?.name },
                      ].map((item, idx) => (
                        <p key={idx} className="text-md text-gray-700">
                          <AutoTranslate>{item.label}</AutoTranslate> <AutoTranslate>{item.value || "N/A"}</AutoTranslate>
                        </p>
                      ))}
                    </div>
                  </div>

                  <div className="qr-card">
                    <h2 className="mb-4">
                      <AutoTranslate>QR Code</AutoTranslate>
                    </h2>
                    {selectedDoc?.qrPath ? (
                      <>
                        <div className="imgWp">
                          <img
                            src={qrCodeUrl}
                            alt="QR Code"
                          />
                        </div>
                        <button
                          onClick={downloadQRCode}
                          className="mt-4 flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors duration-200"
                        >
                          <ArrowDownTrayIcon className="h-4 w-4" />
                          <AutoTranslate>Download QR</AutoTranslate>
                        </button>
                      </>
                    ) : (
                      <div className="text-center text-gray-500 py-8">
                        <QrCodeIcon className="h-12 w-12 mx-auto text-gray-300 mb-2" />
                        <p><AutoTranslate>No QR code available</AutoTranslate></p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Attached Files Section */}
                <div className="mt-8">
                  <div className="attachedWp relative">
                    <h2 className="mb-0">
                      <AutoTranslate>Attached Files</AutoTranslate>
                      <span className="text-sm font-normal text-gray-600">
                        ({selectedFiles.length} selected for trash)
                      </span>
                    </h2>
                    <div className="flex items-center gap-4">
                      <div className="form-group">
                        <input
                          type="text"
                          placeholder="Search files..."
                          value={searchFileTerm}
                          onChange={(e) => setSearchFileTerm(e.target.value)}
                          className="searchIcon"
                        />
                      </div>

                      {/* Share Button */}
                      <button
                        onClick={() => handleShareDocument(selectedDoc)}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors duration-200 whitespace-nowrap"
                        title="Share document"
                      >
                        <ShareIcon className="h-4 w-4" />
                        <AutoTranslate>Share</AutoTranslate>
                      </button>

                      {/* View Shares Button */}
                      {documentsWithShares.has(selectedDoc.id) && (
                        <button
                          onClick={() => handleViewShares(selectedDoc)}
                          className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors duration-200 whitespace-nowrap"
                          title="View shared access"
                        >
                          <UserGroupIcon className="h-4 w-4" />
                          <AutoTranslate>View Shares ({documentShares[selectedDoc.id]?.length || 0})</AutoTranslate>
                        </button>
                      )}

                      {selectedFiles.length > 0 && (
                        <button
                          onClick={handleBulkFileDelete}
                          className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors duration-200 whitespace-nowrap"
                        >
                          <TrashIcon className="h-4 w-4" />
                          <span><AutoTranslate>Move to Trash ({selectedFiles.length})</AutoTranslate></span>
                        </button>
                      )}
                    </div>
                  </div>

                  {loadingFiles ? (
                    <div className="flex justify-center items-center py-12">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                      <span className="ml-3 text-gray-600">
                        <AutoTranslate>Loading files...</AutoTranslate>
                      </span>
                    </div>
                  ) : selectedDoc && filteredDocFiles.length > 0 ? (
                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      {/* Desktop View Table Header - Single Checkbox */}
                      <div
                        className="hidden md:grid bg-gray-50 text-gray-600 font-medium text-sm px-6 py-3 border-b border-gray-200"
                        style={{
                          gridTemplateColumns: "40px minmax(200px, 2.5fr) minmax(80px, 0.8fr) minmax(80px, 0.8fr) minmax(100px, 0.8fr) minmax(130px, 1.2fr) minmax(110px, 1fr) minmax(150px, 1.2fr) minmax(80px, 0.8fr) minmax(80px, 0.8fr)"
                        }}
                      >
                        {/* Single Checkbox Column for Trash */}
                        <div className="text-left">
                          <input
                            type="checkbox"
                            checked={selectAllFilesChecked}
                            onChange={handleSelectAllFiles}
                            className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 cursor-pointer"
                            title="Select all APPROVED files for trash"
                          />
                        </div>

                        <span className="text-left">
                          <AutoTranslate>File Name</AutoTranslate>
                        </span>
                        <span className="text-center">
                          <AutoTranslate>Year</AutoTranslate>
                        </span>
                        <span className="text-center">
                          <AutoTranslate>Version</AutoTranslate>
                        </span>
                        <span className="text-center">
                          <AutoTranslate>Status</AutoTranslate>
                        </span>
                        <span className="text-center">
                          <AutoTranslate>Action By</AutoTranslate>
                        </span>
                        <span className="text-center">
                          <AutoTranslate>Action Date</AutoTranslate>
                        </span>
                        <span className="text-center">
                          <AutoTranslate>Reason</AutoTranslate>
                        </span>
                        <span className="text-center no-print">
                          <AutoTranslate>View</AutoTranslate>
                        </span>
                        <span className="text-center no-print">
                          <AutoTranslate>Action</AutoTranslate>
                        </span>
                      </div>

                      {/* File List */}
                      <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
                        {filteredDocFiles.map((file, index) => {
                          const isSelectedForTrash = selectedFiles.some(f => f.id === file.id);
                          const canDelete = file.status === "APPROVED";

                          return (
                            <div key={file.id || index} className={`hover:bg-gray-50 transition-colors duration-150 ${isSelectedForTrash ? 'bg-blue-50' : ''}`}>
                              {/* Desktop View */}
                              <div
                                className="hidden md:grid items-center px-6 py-4 text-sm"
                                style={{
                                  gridTemplateColumns: "40px minmax(200px, 2.5fr) minmax(80px, 0.8fr) minmax(80px, 0.8fr) minmax(100px, 0.8fr) minmax(130px, 1.2fr) minmax(110px, 1fr) minmax(150px, 1.2fr) minmax(80px, 0.8fr) minmax(80px, 0.8fr)"
                                }}
                              >
                                {/* Single Checkbox for Trash */}
                                <div className="text-left">
                                  {canDelete ? (
                                    <input
                                      type="checkbox"
                                      checked={isSelectedForTrash}
                                      onChange={() => handleSelectFile(file)}
                                      className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 cursor-pointer"
                                    />
                                  ) : (
                                    <span className="text-gray-300">—</span>
                                  )}
                                </div>

                                {/* File Name */}
                                <div className="text-left text-gray-800 break-words">
                                  <strong>{index + 1}.</strong> {file.docName}
                                </div>

                                {/* Year */}
                                <div className="text-center text-gray-700">{file.yearMaster?.name || file.year || "--"}</div>

                                {/* Version */}
                                <div className="text-center text-gray-700">{file.version || "--"}</div>

                                {/* Status */}
                                <div className="text-center">
                                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap
                    ${file.status === "APPROVED" ? "bg-green-100 text-green-800" :
                                      file.status === "REJECTED" ? "bg-red-100 text-red-800" :
                                        "bg-yellow-100 text-yellow-800"}`}
                                  >
                                    {file.status || <AutoTranslate>PENDING</AutoTranslate>}
                                  </span>
                                </div>

                                {/* Action By */}
                                <div className="text-center text-gray-700 truncate" title={file.approvedBy || file.updetedBy}>
                                  {file.approvedBy || file.updetedBy || "--"}
                                </div>

                                {/* Action Date */}
                                <div className="text-center text-gray-700">{formatDate(file.approvedOn || file.updatedOn)}</div>

                                {/* Reason */}
                                <div className="text-center text-gray-700 break-words">{file.rejectionReason || "--"}</div>

                                {/* View Button */}
                                <div className="flex justify-center no-print">
                                  <button
                                    onClick={() => {
                                      setOpeningFileIndex(index);
                                      setSelectedDocFiles(file);
                                      openFile(file).finally(() => setOpeningFileIndex(null));
                                    }}
                                    disabled={openingFileIndex !== null}
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-200 whitespace-nowrap
                      ${openingFileIndex === index ?
                                        "bg-indigo-400 cursor-not-allowed" :
                                        "bg-indigo-600 hover:bg-indigo-700"} text-white`}
                                  >
                                    {openingFileIndex === index ? (
                                      <>
                                        <ArrowPathIcon className="h-3 w-3 animate-spin" />
                                        <AutoTranslate>
                                          {file.ltoArchived && !file.restored ? "Restoring..." : "Opening..."}
                                        </AutoTranslate>
                                      </>
                                    ) : (
                                      <>
                                        {file.ltoArchived && !file.restored ? (
                                          <ArrowPathIcon className="h-3 w-3" />
                                        ) : (
                                          <EyeIcon className="h-3 w-3" />
                                        )}
                                        <AutoTranslate>
                                          {file.ltoArchived && !file.restored ? "Restore" : "View"}
                                        </AutoTranslate>
                                      </>
                                    )}
                                  </button>
                                </div>

                                {/* Action/Delete Button */}
                                <div className="flex justify-center no-print">
                                  {canDelete && (
                                    <button
                                      onClick={() => handleDeleteFile(file)}
                                      className="p-1.5 rounded-full bg-red-100 hover:bg-red-200 transition-colors duration-200"
                                      title="Move to Trash"
                                    >
                                      <TrashIcon className="h-4 w-4 text-red-600" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Mobile View */}
                              <div className="md:hidden p-4">
                                <div className="flex justify-between items-start mb-3">
                                  <div className="flex-1 min-w-0">
                                    {/* Single Checkbox for Mobile */}
                                    {canDelete && (
                                      <label className="flex items-center gap-2 mb-2 text-xs text-gray-500">
                                        <input
                                          type="checkbox"
                                          checked={isSelectedForTrash}
                                          onChange={() => handleSelectFile(file)}
                                          className="h-4 w-4 text-indigo-600 rounded border-gray-300"
                                        />
                                        <span>Select for Trash</span>
                                      </label>
                                    )}
                                    <p className="text-gray-800 font-medium break-words">
                                      <strong>{index + 1}.</strong> {file.docName}
                                    </p>
                                  </div>
                                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ml-2
                    ${file.status === "APPROVED" ? "bg-green-100 text-green-800" :
                                      file.status === "REJECTED" ? "bg-red-100 text-red-800" :
                                        "bg-yellow-100 text-yellow-800"}`}
                                  >
                                    {file.status || <AutoTranslate>PENDING</AutoTranslate>}
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 gap-3 text-sm mt-3">
                                  <div>
                                    <p className="text-xs text-gray-500"><AutoTranslate>Year</AutoTranslate></p>
                                    <p className="text-gray-700">{file.yearMaster?.name || file.year || "--"}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-gray-500"><AutoTranslate>Version</AutoTranslate></p>
                                    <p className="text-gray-700">{file.version || "--"}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-gray-500"><AutoTranslate>Action By</AutoTranslate></p>
                                    <p className="text-gray-700 truncate" title={file.approvedBy || file.updetedBy}>
                                      {file.approvedBy || file.updetedBy || "--"}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-gray-500"><AutoTranslate>Action Date</AutoTranslate></p>
                                    <p className="text-gray-700">{formatDate(file.approvedOn || file.updatedOn)}</p>
                                  </div>
                                  <div className="col-span-2">
                                    <p className="text-xs text-gray-500"><AutoTranslate>Reason</AutoTranslate></p>
                                    <p className="text-gray-700 break-words">{file.rejectionReason || "--"}</p>
                                  </div>
                                </div>

                                <div className="mt-4 flex justify-between items-center gap-3">
                                  <button
                                    onClick={() => {
                                      setOpeningFileIndex(index);
                                      setSelectedDocFiles(file);
                                      openFile(file).finally(() => setOpeningFileIndex(null));
                                    }}
                                    disabled={openingFileIndex !== null}
                                    className={`flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-200
                      ${openingFileIndex === index ?
                                        "bg-indigo-400 cursor-not-allowed" :
                                        "bg-indigo-600 hover:bg-indigo-700"} text-white`}
                                  >
                                    {openingFileIndex === index ? (
                                      <>
                                        <ArrowPathIcon className="h-4 w-4 animate-spin" />
                                        <AutoTranslate>
                                          {file.ltoArchived && !file.restored ? "Restoring..." : "Opening..."}
                                        </AutoTranslate>
                                      </>
                                    ) : (
                                      <>
                                        {file.ltoArchived && !file.restored ? (
                                          <ArrowPathIcon className="h-4 w-4" />
                                        ) : (
                                          <EyeIcon className="h-4 w-4" />
                                        )}
                                        <AutoTranslate>
                                          {file.ltoArchived && !file.restored ? "Restore" : "View File"}
                                        </AutoTranslate>
                                      </>
                                    )}
                                  </button>

                                  {canDelete && (
                                    <button
                                      onClick={() => handleDeleteFile(file)}
                                      className="p-2 rounded-lg bg-red-100 hover:bg-red-200 transition-colors duration-200"
                                      title="Move to Trash"
                                    >
                                      <TrashIcon className="h-5 w-5 text-red-600" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-12 border border-dashed border-gray-300 rounded-lg">
                      <DocumentIcon className="h-12 w-12 mx-auto text-gray-300 mb-3" />
                      <p className="text-gray-500">
                        <AutoTranslate>No attached files found</AutoTranslate>
                      </p>
                      {searchFileTerm && (
                        <p className="text-sm text-gray-400 mt-1">
                          <AutoTranslate>Try adjusting your search term</AutoTranslate>
                        </p>
                      )}
                    </div>
                  )}
                </div>

              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Single File Deletion */}
      {confirmDeleteModalVisible && (
        <>
          <div className="overlayModal">
            <div className="document-modal modal-sm">
              {/* Header */}
              <div className="modal-header">
                <div className="modal-title">
                  <h2><AutoTranslate>Move to Trash</AutoTranslate></h2>
                </div>
              </div>

              {/* Modal body Content */}
              <div className="modal-body">
                <div className="bodyScroller print:overflow-visible print:max-h-none">
                  <p className="mb-4">
                    <AutoTranslate>Are you sure you want to move this file to trash?</AutoTranslate>
                    <br />
                    <strong>"{fileToDelete?.docName}"</strong>
                  </p>
                  <div className="flex justify-end gap-4">
                    <button
                      onClick={() => setConfirmDeleteModalVisible(false)}
                      className="btn-cancel"
                      disabled={isDeleteConfirmDisabled}
                    >
                      <AutoTranslate>Cancel</AutoTranslate>
                    </button>
                    <button
                      onClick={confirmDeleteFile}
                      disabled={isDeleteConfirmDisabled}
                      className={`px-4 py-2 rounded-md text-white ${isDeleteConfirmDisabled
                        ? 'bg-gray-400 cursor-not-allowed'
                        : 'bg-red-600 hover:bg-red-700'} transition-colors`}
                    >
                      {isDeleteConfirmDisabled ? (
                        <AutoTranslate>Processing...</AutoTranslate>
                      ) : (
                        <AutoTranslate>Move to Trash</AutoTranslate>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </>
      )}

      {/* Confirmation Modal for Bulk File Deletion (inside modal) */}
      {bulkFileDeleteModalVisible && (
        <div className="overlayModal">
          <div className="document-modal modal-sm">
            {/* Header */}
            <div className="modal-header">
              <div className="modal-title">
                <h2><AutoTranslate>Bulk Move to Trash</AutoTranslate></h2>
              </div>
            </div>

            {/* Modal body Content */}
            <div className="modal-body">
              <div className="bodyScroller print:overflow-visible print:max-h-none">
                <p className="mb-4">
                  <AutoTranslate>Are you sure you want to move {selectedFiles.length} file(s) to trash?</AutoTranslate>
                </p>
                <ul className="mb-4 max-h-40 overflow-y-auto">
                  {selectedFiles.slice(0, 5).map((file, index) => (
                    <li key={index} className="text-sm text-gray-600 truncate">
                      • {file.docName}
                    </li>
                  ))}
                  {selectedFiles.length > 5 && (
                    <li className="text-sm text-gray-500">
                      ... and {selectedFiles.length - 5} more
                    </li>
                  )}
                </ul>
                <div className="flex justify-end gap-4">
                  <button
                    onClick={() => setBulkFileDeleteModalVisible(false)}
                    className="btn-cancel"
                    disabled={isBulkFileDeleting}
                  >
                    <AutoTranslate>Cancel</AutoTranslate>
                  </button>
                  <button
                    onClick={confirmBulkFileDelete}
                    disabled={isBulkFileDeleting}
                    className={`px-4 py-2 rounded-md text-white ${isBulkFileDeleting
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-red-600 hover:bg-red-700'} transition-colors`}
                  >
                    {isBulkFileDeleting ? (
                      <AutoTranslate>Processing...</AutoTranslate>
                    ) : (
                      <AutoTranslate>Move All to Trash</AutoTranslate>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Bulk Document Deletion (main table) */}
      {bulkDocDeleteModalVisible && (
        <div className="overlayModal">
          <div className="document-modal modal-sm">

            {/* Header */}
            <div className="modal-header">
              <div className="modal-title">
                <h2><AutoTranslate>Bulk Move to Trash</AutoTranslate></h2>
              </div>
              <div className="headerRight">
                {/* Close Button */}
                <button className="closeBtn" onClick={() => setBulkDocDeleteModalVisible(false)} disabled={isBulkDocDeleting} title="Close">
                  <MdOutlineClose />
                </button>
              </div>

            </div>

            {/* Modal body Content */}
            <div className="modal-body">
              <div className="bodyScroller print:overflow-visible print:max-h-none">
                <p className="mb-4">
                  <AutoTranslate>Are you sure you want to move all approved files from {selectedDocuments.length} document(s) to trash?</AutoTranslate>
                  <br />
                  <small className="text-gray-600">
                    <AutoTranslate>This will move only APPROVED files from the selected documents to trash.</AutoTranslate>
                  </small>
                </p>
                <ul className="mb-4 max-h-40 overflow-y-auto">
                  {selectedDocuments.slice(0, 5).map((doc, index) => {
                    const approvedFilesCount = doc.documentDetails?.filter(file =>
                      !file.isDeleted && file.status === "APPROVED"
                    ).length || 0;
                    return (
                      <li key={index} className="text-sm text-gray-600 truncate">
                        • {doc.title} ({approvedFilesCount} approved file{approvedFilesCount !== 1 ? 's' : ''})
                      </li>
                    );
                  })}
                  {selectedDocuments.length > 5 && (
                    <li className="text-sm text-gray-500">
                      ... and {selectedDocuments.length - 5} more
                    </li>
                  )}
                </ul>
                <div className="flex justify-end gap-4">
                  <button
                    onClick={() => setBulkDocDeleteModalVisible(false)}
                    className="btn-cancel"
                    disabled={isBulkDocDeleting}
                  >
                    <AutoTranslate>Cancel</AutoTranslate>
                  </button>
                  <button
                    onClick={confirmBulkDocumentDelete}
                    disabled={isBulkDocDeleting}
                    className={`btn-primary ${isBulkDocDeleting
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-red-600 hover:bg-red-700'} transition-colors`}
                  >
                    {isBulkDocDeleting ? (
                      <AutoTranslate>Processing...</AutoTranslate>
                    ) : (
                      <AutoTranslate>Move All to Trash</AutoTranslate>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share Document Modal (Single Document) */}
      {shareModalVisible && (
        <div className="overlayModal">
          <div className="document-modal modal-sm">

            {/* Header */}
            <div className="modal-header">
              <div className="modal-title">
                <h2><AutoTranslate>Share Document</AutoTranslate></h2>
              </div>
              <div className="headerRight">
                {/* Close Button */}
                <button className="closeBtn" onClick={() => {
                  setShareModalVisible(false);
                  setDocumentToShare(null);
                  setShareRecipients([]);
                  setShareEndTime("");
                  setSelectedFileIds([]);
                }} disabled={sharingDocument} title="Close">
                  <MdOutlineClose />
                </button>
              </div>

            </div>

            {/* Modal body Content */}
            <div className="modal-body">
              <div className="bodyScroller print:overflow-visible print:max-h-none">
                <div className="mb-4">
                  <p className="text-sm text-gray-600 mb-2">
                    <AutoTranslate>Document:</AutoTranslate> {documentToShare?.title}
                  </p>
                  <p className="text-sm text-gray-600">
                    <AutoTranslate>Selected {selectedFileIds.length} file(s) to share with employees in your department.</AutoTranslate>
                  </p>
                  <p className="text-sm text-blue-600 mt-1">
                    <AutoTranslate>You can change which files to share by checking/unchecking files in the document details.</AutoTranslate>
                  </p>
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <AutoTranslate>Select Employees</AutoTranslate>
                  </label>
                  {loadingEmployees ? (
                    <div className="flex items-center">
                      <ArrowPathIcon className="h-4 w-4 mr-2 animate-spin text-blue-600" />
                      <AutoTranslate>Loading employees...</AutoTranslate>
                    </div>
                  ) : (
                    <div className="max-h-48 overflow-y-auto border rounded-lg p-2">
                      {availableEmployees.length === 0 ? (
                        <p className="text-sm text-gray-500">
                          <AutoTranslate>No other employees in this department</AutoTranslate>
                        </p>
                      ) : (
                        availableEmployees.map(emp => (
                          <div key={emp.id} className="flex items-center mb-2">
                            <input
                              type="checkbox"
                              id={`emp-${emp.id}`}
                              checked={shareRecipients.includes(emp.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setShareRecipients([...shareRecipients, emp.id]);
                                } else {
                                  setShareRecipients(shareRecipients.filter(id => id !== emp.id));
                                }
                              }}
                              className="h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                            />
                            <label htmlFor={`emp-${emp.id}`} className="ml-2 text-sm text-gray-700">
                              {emp.name} ({emp.email})
                            </label>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <div className="flex items-center">
                      <ClockIcon className="h-4 w-4 mr-1" />
                      <AutoTranslate>Expiration Time (Optional)</AutoTranslate>
                    </div>
                  </label>

                  <div className="grid grid-cols-2 gap-3 mb-2">
                    {/* Date Picker */}
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">
                        <AutoTranslate>Date</AutoTranslate>
                      </label>
                      <input
                        type="date"
                        value={shareDate}
                        onChange={(e) => {
                          setShareDate(e.target.value);
                          if (!e.target.value) {
                            setShareTime("");
                          } else if (e.target.value === new Date().toISOString().split('T')[0]) {
                            // If selecting today, auto-select next available time
                            const nextTime = getNextAvailableTime();
                            setShareTime(`${nextTime.hour}:${nextTime.minute}`);
                          }
                        }}
                        min={new Date().toISOString().split('T')[0]}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    {/* Time Picker */}
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">
                        <AutoTranslate>Time</AutoTranslate>
                      </label>
                      <select
                        value={shareTime}
                        onChange={(e) => setShareTime(e.target.value)}
                        disabled={!shareDate}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">--:--</option>
                        {generateTimeOptions().map((time, index) => (
                          <option
                            key={index}
                            value={time.value}
                            disabled={time.disabled}
                            className={time.disabled ? 'text-gray-400 bg-gray-100' : ''}
                          >
                            {time.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Display selected date-time */}
                  {shareDate && shareTime && (
                    <div className="text-sm bg-blue-50 p-2 rounded border border-blue-200 mb-2">
                      <AutoTranslate>Selected:</AutoTranslate> {shareDate} {shareTime}
                      {(() => {
                        const selectedDateTime = new Date(`${shareDate}T${shareTime}`);
                        const now = new Date();
                        if (selectedDateTime < now) {
                          return (
                            <span className="text-red-600 ml-2">
                              <ExclamationTriangleIcon className="h-4 w-4 inline mr-1" />
                              <AutoTranslate>(Past time!)</AutoTranslate>
                            </span>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  )}

                  <div className="flex items-center mt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const now = new Date();
                        setShareDate(now.toISOString().split('T')[0]);
                        const nextTime = getNextAvailableTime();
                        setShareTime(`${nextTime.hour}:${nextTime.minute}`);
                      }}
                      className="text-sm text-blue-600 hover:text-blue-800 flex items-center"
                    >
                      <ClockIcon className="h-4 w-4 mr-1" />
                      <AutoTranslate>Set to next available time</AutoTranslate>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShareDate("");
                        setShareTime("");
                      }}
                      className="ml-4 text-sm text-gray-600 hover:text-gray-800 flex items-center"
                    >
                      <XMarkIcon className="h-4 w-4 mr-1" />
                      <AutoTranslate>Clear</AutoTranslate>
                    </button>
                  </div>

                  <p className="text-xs text-gray-500 mt-2">
                    <AutoTranslate>Leave empty for permanent access</AutoTranslate>
                  </p>
                </div>
                <div className="flex justify-end gap-4">
                  <button
                    onClick={() => {
                      setShareModalVisible(false);
                      setDocumentToShare(null);
                      setShareRecipients([]);
                      setShareEndTime("");
                      setSelectedFileIds([]);
                    }}
                    className="btn-cancel"
                    disabled={sharingDocument}
                  >
                    <AutoTranslate>Cancel</AutoTranslate>
                  </button>
                  <button
                    onClick={handleShareSubmit}
                    disabled={sharingDocument || shareRecipients.length === 0 || selectedFileIds.length === 0}
                    className={`px-4 py-2 rounded-md text-white ${(sharingDocument || shareRecipients.length === 0 || selectedFileIds.length === 0)
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-700'} transition-colors flex items-center`}
                  >
                    {sharingDocument ? (
                      <>
                        <ArrowPathIcon className="h-4 w-4 mr-2 animate-spin" />
                        <AutoTranslate>Sharing...</AutoTranslate>
                      </>
                    ) : (
                      <>
                        <ShareIcon className="h-4 w-4 mr-2" />
                        <AutoTranslate>Share {selectedFileIds.length} File(s)</AutoTranslate>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Share Document Modal */}
      {bulkShareModalVisible && (
        <div className="overlayModal">
          <div className="document-modal modal-sm">

            {/* Header */}
            <div className="modal-header">
              <div className="modal-title">
                <h2><AutoTranslate>Bulk Share Documents</AutoTranslate></h2>
              </div>
              <div className="headerRight">
                {/* Close Button */}
                <button className="closeBtn" onClick={() => {
                  setBulkShareModalVisible(false);
                  setShareRecipients([]);
                  setShareEndTime("");
                }} disabled={isBulkSharing} title="Close">
                  <MdOutlineClose />
                </button>
              </div>
            </div>

            {/* Modal body Content */}
            <div className="modal-body">
              <div className="bodyScroller print:overflow-visible print:max-h-none">
                <div className="mb-4">
                  <p className="text-sm text-gray-600 mb-2">
                    <AutoTranslate>Sharing all approved files from {selectedDocuments.length} document(s) with employees in your department.</AutoTranslate>
                  </p>

                  <div className="mb-3">
                    <p className="text-sm font-medium text-gray-700">
                      <AutoTranslate>Selected Documents:</AutoTranslate>
                    </p>
                    <ul className="max-h-32 overflow-y-auto border rounded-lg p-2 mt-1">
                      {selectedDocuments.slice(0, 5).map((doc, index) => {
                        const approvedFilesCount = doc.documentDetails?.filter(f =>
                          f.status === "APPROVED" && !f.isDeleted
                        ).length || 0;
                        return (
                          <li key={doc.id} className="text-sm text-gray-600 truncate">
                            • {doc.title} ({approvedFilesCount} approved file{approvedFilesCount !== 1 ? 's' : ''})
                          </li>
                        );
                      })}
                      {selectedDocuments.length > 5 && (
                        <li className="text-sm text-gray-500">
                          ... and {selectedDocuments.length - 5} more
                        </li>
                      )}
                    </ul>
                  </div>

                  <p className="text-sm text-blue-600">
                    <AutoTranslate>This will share ALL approved files from each selected document.</AutoTranslate>
                  </p>
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <AutoTranslate>Select Employees</AutoTranslate>
                  </label>
                  {loadingEmployees ? (
                    <div className="flex items-center">
                      <ArrowPathIcon className="h-4 w-4 mr-2 animate-spin text-blue-600" />
                      <AutoTranslate>Loading employees...</AutoTranslate>
                    </div>
                  ) : (
                    <div className="max-h-48 overflow-y-auto border rounded-lg p-2">
                      {availableEmployees.length === 0 ? (
                        <p className="text-sm text-gray-500">
                          <AutoTranslate>No other employees in this department</AutoTranslate>
                        </p>
                      ) : (
                        availableEmployees.map(emp => (
                          <div key={emp.id} className="flex items-center mb-2">
                            <input
                              type="checkbox"
                              id={`bulk-emp-${emp.id}`}
                              checked={shareRecipients.includes(emp.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setShareRecipients([...shareRecipients, emp.id]);
                                } else {
                                  setShareRecipients(shareRecipients.filter(id => id !== emp.id));
                                }
                              }}
                              className="h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                            />
                            <label htmlFor={`bulk-emp-${emp.id}`} className="ml-2 text-sm text-gray-700">
                              {emp.name} ({emp.email})
                            </label>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <div className="flex items-center">
                      <ClockIcon className="h-4 w-4 mr-1" />
                      <AutoTranslate>Expiration Time (Optional)</AutoTranslate>
                    </div>
                  </label>
                  <input
                    type="datetime-local"
                    value={shareEndTime}
                    onChange={(e) => setShareEndTime(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    min={getMinDateTime()} // FIXED: This prevents past dates/times
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    <AutoTranslate>Leave empty for permanent access</AutoTranslate>
                  </p>
                </div>

                <div className="flex justify-end gap-4">
                  <button
                    onClick={() => {
                      setBulkShareModalVisible(false);
                      setShareRecipients([]);
                      setShareEndTime("");
                    }}
                    className="btn-cancel"
                    disabled={isBulkSharing}
                  >
                    <AutoTranslate>Cancel</AutoTranslate>
                  </button>
                  <button
                    onClick={confirmBulkDocumentShare}
                    disabled={isBulkSharing || shareRecipients.length === 0}
                    className={`px-4 py-2 rounded-md text-white ${(isBulkSharing || shareRecipients.length === 0)
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-green-600 hover:bg-green-700'} transition-colors flex items-center`}
                  >
                    {isBulkSharing ? (
                      <>
                        <ArrowPathIcon className="h-4 w-4 mr-2 animate-spin" />
                        <AutoTranslate>Sharing...</AutoTranslate>
                      </>
                    ) : (
                      <>
                        <ShareIcon className="h-4 w-4 mr-2" />
                        <AutoTranslate>Share {selectedDocuments.length} Document(s)</AutoTranslate>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Shares Modal */}
      {viewSharesModalVisible && (
        <div className="overlayModal">
          <div className="document-modal">
            {/* Header */}
            <div className="modal-header">
              <div className="modal-title">
                <h2>
                  <AutoTranslate>Shared Access</AutoTranslate>
                </h2>
              </div>
              <div className="headerRight">
                {/* Close Button */}
                <button
                  onClick={() => setViewSharesModalVisible(false)}
                  className="closeBtn"
                >
                  <MdOutlineClose />
                </button>
              </div>
            </div>
            {/* Modal body Content */}
            <div className="modal-body">
              <div className="bodyScroller print:overflow-visible print:max-h-none">
                {selectedDocShares.length === 0 ? (
                  <div className="text-center py-8">
                    <UserGroupIcon className="h-12 w-12 mx-auto text-gray-300 mb-2" />
                    <p className="text-gray-500">
                      <AutoTranslate>No shares found for this document</AutoTranslate>
                    </p>
                  </div>
                ) : (
                  <div className="table-wrapper">
                    <table className="">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="text-center">
                            <AutoTranslate>SN</AutoTranslate>
                          </th>
                          <th>
                            <AutoTranslate>Shared To</AutoTranslate>
                          </th>
                          <th>
                            <AutoTranslate>Files Shared</AutoTranslate>
                          </th>
                          <th>
                            <AutoTranslate>Shared Date</AutoTranslate>
                          </th>
                          <th>
                            <AutoTranslate>Expiration Time</AutoTranslate>
                          </th>
                          <th>
                            <AutoTranslate>Status</AutoTranslate>
                          </th>
                          <th className="text-center">
                            <AutoTranslate>Actions</AutoTranslate>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedDocShares.map((share, index) => (
                          <tr key={share.id} className="hover:bg-gray-50">
                            <td className="text-center">{index + 1}</td>
                            <td>{share.sharedToName}</td>
                            <td>

                              {share.sharedFileNames && share.sharedFileNames.length > 0 && (
                                <div className="text-xs text-gray-500 mt-1">
                                  {share.sharedFileNames.slice(0, 2).map((name, i) => (
                                    <div key={i}>{name}</div>
                                  ))}
                                  {share.sharedFileNames.length > 2 && (
                                    <div>... and {share.sharedFileNames.length - 2} more</div>
                                  )}
                                </div>
                              )}
                            </td>
                            <td>{formatDateTime(share.sharedDate)}</td>
                            <td>
                              {share.endTime ? formatDateTime(share.endTime) : "Permanent"}
                            </td>
                            <td>
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${share.isExpired ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                                }`}>
                                {share.isExpired ? 'Expired' : 'Active'}
                              </span>
                            </td>
                            <td>
                              <div className="btn-center">
                                <button
                                  onClick={() => handleRevokeShare(share)}
                                  disabled={share.isExpired}
                                  className={`delBtn ${share.isExpired ? 'cursor-not-allowed' : ''}`}>
                                  <TrashIcon />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Revoke Share Confirmation Modal */}
      {revokeShareModalVisible && (
        <div className="overlayModal">
          <div className="document-modal modal-sm">

            {/* Header */}
            <div className="modal-header">
              <div className="modal-title">
                <h2><AutoTranslate>Revoke Share Access</AutoTranslate></h2>
              </div>
              <div className="headerRight">

                {/* Close Button */}
                <button className="closeBtn" onClick={() => {
                  setRevokeShareModalVisible(false);
                  setShareToRevoke(null);
                  setRevokeReason("");
                }} title="Close">
                  <MdOutlineClose />
                </button>
              </div>

            </div>

            {/* Modal body Content */}
            <div className="modal-body">
              <div className="bodyScroller print:overflow-visible print:max-h-none">
                <div className="mb-4">
                  <p className="mb-2">
                    <AutoTranslate>Are you sure you want to revoke access for:</AutoTranslate>
                  </p>
                  <p className="font-semibold">{shareToRevoke?.sharedToName}</p>
                  <p className="text-sm text-gray-600 mt-1">
                    <AutoTranslate>Document:</AutoTranslate> {shareToRevoke?.documentName}
                  </p>
                  <p className="text-sm text-gray-600">
                    <AutoTranslate>Files shared:</AutoTranslate> {shareToRevoke?.totalFilesShared || 1}
                  </p>
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <AutoTranslate>Reason (Optional)</AutoTranslate>
                  </label>
                  <textarea
                    value={revokeReason}
                    onChange={(e) => setRevokeReason(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows="3"
                    placeholder="Enter reason for revoking access..."
                  />
                </div>
                <div className="flex justify-end gap-4">
                  <button
                    onClick={() => {
                      setRevokeShareModalVisible(false);
                      setShareToRevoke(null);
                      setRevokeReason("");
                    }}
                    className="btn-cancel"
                  >
                    <AutoTranslate>Cancel</AutoTranslate>
                  </button>
                  <button
                    onClick={confirmRevokeShare}
                    className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors flex items-center"
                  >
                    <ExclamationTriangleIcon className="h-4 w-4 mr-2" />
                    <AutoTranslate>Revoke Access</AutoTranslate>
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      <LegalHoldModal
        isOpen={isHoldModalOpen}
        onClose={() => setIsHoldModalOpen(false)}
        headerId={selectedHeaderId}
        onSuccess={fetchDocuments}
      />

      {/* ================= RELEASE LEGAL HOLD CONFIRMATION MODAL ================= */}
      {isReleaseModalOpen && (
        <div className="overlayModal">
          <div className="document-modal modal-sm">
            {/* Header */}
            <div className="modal-header">
              <div className="modal-title">
                <h2><AutoTranslate>Release Legal Hold</AutoTranslate></h2>
              </div>
              <div className="headerRight">
                <button
                  className="closeBtn"
                  onClick={() => !isReleasing && setIsReleaseModalOpen(false)}
                  disabled={isReleasing}
                  title="Close"
                >
                  <MdOutlineClose />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="modal-body">
              <div className="bodyScroller print:overflow-visible print:max-h-none">

                <div className="flex items-start mb-4">
                  <ExclamationTriangleIcon className="h-6 w-6 text-yellow-500 mr-3 mt-1 flex-shrink-0" />
                  <p className="text-gray-700">
                    <AutoTranslate>Are you sure you want to release this legal hold?</AutoTranslate>
                    <br />
                    <span className="text-sm text-gray-500 mt-1 block">
                      <AutoTranslate>
                        Releasing the hold will make this document eligible for archiving/retention according to the policy.
                      </AutoTranslate>
                    </span>
                  </p>
                </div>

                {/* Buttons */}
                <div className="flex justify-end gap-4 mt-6">
                  <button
                    onClick={() => setIsReleaseModalOpen(false)}
                    className="btn-cancel"
                    disabled={isReleasing}
                  >
                    <AutoTranslate>Cancel</AutoTranslate>
                  </button>
                  <button
                    onClick={confirmReleaseHold}
                    disabled={isReleasing}
                    className={`px-4 py-2 rounded-md text-white ${isReleasing ? 'bg-gray-400 cursor-not-allowed' : 'bg-red-600 hover:bg-red-700'
                      } transition-colors flex items-center`}
                  >
                    {isReleasing ? (
                      <>
                        <ArrowPathIcon className="h-4 w-4 mr-2 animate-spin" />
                        <AutoTranslate>Releasing...</AutoTranslate>
                      </>
                    ) : (
                      <>
                        <LuLockOpen className="h-4 w-4 mr-2" />
                        <AutoTranslate>Release Hold</AutoTranslate>
                      </>
                    )}
                  </button>
                </div>

              </div>
            </div>
          </div>
        </div>
      )}


    </div>
  );
};

export default ApprovedDoc;