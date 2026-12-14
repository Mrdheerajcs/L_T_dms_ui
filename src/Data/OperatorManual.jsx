import React, { useState, useEffect, useMemo } from "react";
import { IoIosArrowForward, IoIosArrowBack } from "react-icons/io";
import { MdRemoveRedEye, MdOutlineClose } from "react-icons/md";
import { ArrowPathIcon, EyeIcon, ArrowDownTrayIcon } from "@heroicons/react/24/solid";
import { API_HOST } from "../API/apiConfig";
import apiClient from "../API/apiClient";
import FilePreviewModal from "../Components/FilePreviewModal";
import LoadingComponent from "../Components/LoadingComponent";
import AutoTranslate from "../i18n/AutoTranslate";
import Popup from "../Components/Popup";

// Must match @RequestMapping("/manuals") in OperatorManualController
const MANUALS_API = `${API_HOST}/manuals`;

// Errors from blob responses arrive as a blob containing JSON {message}
const readBlobError = async (error, fallback) => {
  if (error?.response) {
    const data = error.response.data;
    if (data instanceof Blob) {
      try {
        const json = JSON.parse(await data.text());
        return json.message || `Error: ${error.response.status}`;
      } catch {
        return `Error: ${error.response.status}`;
      }
    }
    if (data && typeof data === "object") {
      return data.message || `Error: ${error.response.status}`;
    }
    return `Error: ${error.response.status}`;
  }
  if (error?.request) return "No response from server";
  return error?.message || fallback;
};

const OperatorManuals = () => {
  const [manuals, setManuals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);
  const [popupMessage, setPopupMessage] = useState(null);

  // details modal (list of files of one manual)
  const [isOpen, setIsOpen] = useState(false);
  const [selectedManual, setSelectedManual] = useState(null);
  const [searchFileTerm, setSearchFileTerm] = useState("");
  const [openingFileId, setOpeningFileId] = useState(null);

  // file preview
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [blobUrl, setBlobUrl] = useState("");
  const [contentType, setContentType] = useState("");
  const [selectedDocFile, setSelectedDocFile] = useState(null);

  const showPopup = (message, type = "info") => {
    setPopupMessage({
      message,
      type,
      onClose: () => setPopupMessage(null),
    });
  };

  useEffect(() => {
    fetchManuals();
  }, []);

  const fetchManuals = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get(MANUALS_API);
      setManuals(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      showPopup(await readBlobError(error, "Failed to load manuals"), "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchFile = (file, action) =>
    apiClient.get(`${MANUALS_API}/files/${file.detailId}`, {
      params: { action },
      responseType: "blob",
    });

  const openFile = async (file) => {
    try {
      setOpeningFileId(file.detailId);
      const response = await fetchFile(file, "view");
      const type = response.headers["content-type"] || "application/pdf";
      const blob = new Blob([response.data], { type });
      const url = URL.createObjectURL(blob);

      setBlobUrl(url);
      setContentType(type);
      setSelectedDocFile({ ...file, docName: file.fileName });
      setIsModalOpen(true);
    } catch (error) {
      showPopup(await readBlobError(error, "Failed to open the manual"), "error");
    } finally {
      setOpeningFileId(null);
    }
  };

  // Server decides if download is allowed (dms.manuals.download-allowed)
  const downloadFile = async (file) => {
    try {
      const response = await fetchFile(file, "download");
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.download = file.fileName || "manual";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      showPopup(await readBlobError(error, "Download is not allowed"), "error");
    }
  };

  const openModal = (manual) => {
    setSelectedManual(manual);
    setSearchFileTerm("");
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
    setSelectedManual(null);
  };

  const closePreview = () => {
    setIsModalOpen(false);
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    setBlobUrl("");
  };

  const formatDate = (value) => {
    if (!value) return "-";
    const d = new Date(value);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  // ---------- search + pagination (same as the other pages) ----------
  const filteredManuals = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return manuals.filter(
      (m) =>
        m.title?.toLowerCase().includes(term) ||
        m.subject?.toLowerCase().includes(term) ||
        m.fileNo?.toLowerCase().includes(term) ||
        m.category?.toLowerCase().includes(term) ||
        m.publishedBy?.toLowerCase().includes(term)
    );
  }, [manuals, searchTerm]);

  const totalItems = filteredManuals.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const paginatedManuals = filteredManuals.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getPageNumbers = () => {
    const maxPageNumbers = 5;
    const startPage = Math.floor((currentPage - 1) / maxPageNumbers) * maxPageNumbers + 1;
    const endPage = Math.min(startPage + maxPageNumbers - 1, totalPages);
    return Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i);
  };

  const filteredFiles = useMemo(() => {
    const files = selectedManual?.files || [];
    const term = searchFileTerm.toLowerCase();
    return files.filter(
      (f) =>
        f.fileName?.toLowerCase().includes(term) ||
        String(f.version || "").toLowerCase().includes(term)
    );
  }, [selectedManual, searchFileTerm]);

  if (loading) {
    return <LoadingComponent />;
  }

  return (
    <div className="">
      <div className="title">
        <h1><AutoTranslate>Operator Manuals</AutoTranslate></h1>
      </div>

      {popupMessage && (
        <Popup
          message={popupMessage.message}
          type={popupMessage.type}
          onClose={popupMessage.onClose}
        />
      )}

      <div className="card">
        <div className="grid grid-col-4 mb-4">
          {/* Items Per Page */}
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

          {/* Search */}
          <div className="form-group">
            <label htmlFor="searchId">
              <AutoTranslate>Search</AutoTranslate>
            </label>
            <input
              type="text"
              id="searchId"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
        </div>

        <div className="table-wrapper">
          <table className="">
            <thead>
              <tr>
                <th className="text-center"><AutoTranslate>SN</AutoTranslate></th>
                <th><AutoTranslate>Title</AutoTranslate></th>
                <th><AutoTranslate>File No</AutoTranslate></th>
                <th><AutoTranslate>Subject</AutoTranslate></th>
                <th><AutoTranslate>Category</AutoTranslate></th>
                <th><AutoTranslate>Published Date</AutoTranslate></th>
                <th><AutoTranslate>Published By</AutoTranslate></th>
                <th><AutoTranslate>No. Of Attached Files</AutoTranslate></th>
                <th className="text-center"><AutoTranslate>View</AutoTranslate></th>
              </tr>
            </thead>
            <tbody>
              {paginatedManuals.length > 0 ? (
                paginatedManuals.map((m, index) => (
                  <tr key={m.headerId}>
                    <td className="text-center">
                      {(currentPage - 1) * itemsPerPage + index + 1}
                    </td>
                    <td>{m.title}</td>
                    <td>{m.fileNo}</td>
                    <td>{m.subject}</td>
                    <td>{m.category}</td>
                    <td>{formatDate(m.publishedOn)}</td>
                    <td>{m.publishedBy || "N/A"}</td>
                    <td className="text-center">{(m.files || []).length}</td>
                    <td className="text-center">
                      <div className="btn-center">
                        <button className="viewBtn" onClick={() => openModal(m)}>
                          <MdRemoveRedEye />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" className="text-center">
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
              <span className="text-sm text-gray-700 mx-2">
                (<AutoTranslate>Pages</AutoTranslate> {totalPages})
              </span>
            </div>
          </div>
          <div className="items">
            <div className="paginationBtn">
              <button
                title={`${currentPage === 1 || totalPages === 0 ? "End" : "Previous"}`}
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1 || totalPages === 0}
                className={`${currentPage === 1 || totalPages === 0 ? "cursor-not-allowed" : ""}`}
              >
                <IoIosArrowBack />
              </button>

              {totalPages > 0 &&
                getPageNumbers().map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`${currentPage === page ? "active" : ""}`}
                  >
                    {page}
                  </button>
                ))}

              <button
                title={`${currentPage === totalPages || totalPages === 0 ? "End" : "Next"}`}
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages || totalPages === 0}
                className={`${currentPage === totalPages || totalPages === 0 ? "cursor-not-allowed" : ""}`}
              >
                <IoIosArrowForward />
              </button>
            </div>
          </div>
        </div>

        {/* Manual details modal */}
        {isOpen && selectedManual && (
          <div className="overlayModal">
            <div className="document-modal">
              <div className="modal-header">
                <div className="modal-title">
                  <div className="flex items-center space-x-2">
                    <p className="text-lg font-extrabold text-indigo-600 border-b-4 border-indigo-600">D</p>
                    <p className="text-lg font-extrabold text-indigo-600 border-t-4 border-indigo-600">MS</p>
                  </div>
                  <h2><AutoTranslate>Manual Information</AutoTranslate></h2>
                </div>
                <div className="headerRight">
                  <p className="text-sm text-gray-600 mt-2 sm:mt-0">
                    <strong><AutoTranslate>Published Date:</AutoTranslate></strong> {formatDate(selectedManual.publishedOn)}
                  </p>
                  <button className="closeBtn" onClick={closeModal} title="Close">
                    <MdOutlineClose />
                  </button>
                </div>
              </div>

              <div className="modal-body">
                <div className="bodyScroller">
                  <div className="top-section">
                    <div className="info-card">
                      <div className="info-grid">
                        {[
                          { label: "File No.", value: selectedManual.fileNo },
                          { label: "Title", value: selectedManual.title },
                          { label: "Subject", value: selectedManual.subject },
                          { label: "Category", value: selectedManual.category },
                          { label: "Published By", value: selectedManual.publishedBy },
                        ].map((item, idx) => (
                          <p key={idx} className="text-md text-gray-700">
                            <AutoTranslate>{item.label}</AutoTranslate> <AutoTranslate>{item.value || "N/A"}</AutoTranslate>
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-8">
                    <div className="attachedWp relative">
                      <h2 className="mb-0"><AutoTranslate>Attached Files</AutoTranslate></h2>
                      <div className="form-group">
                        <input
                          type="text"
                          placeholder="Search Files..."
                          value={searchFileTerm}
                          onChange={(e) => setSearchFileTerm(e.target.value)}
                          maxLength={20}
                          className="searchIcon"
                        />
                      </div>
                    </div>

                    {filteredFiles.length > 0 ? (
                      <div className="border border-gray-200 rounded-lg shadow-sm overflow-x-auto">
                        <div
                          className="hidden md:grid bg-gray-100 text-gray-700 font-semibold text-sm px-4 py-2 sticky top-0"
                          style={{ gridTemplateColumns: "minmax(200px, 3fr) minmax(80px, 0.8fr) minmax(80px, 0.8fr) minmax(100px, 0.8fr) minmax(160px, 1.2fr)" }}
                        >
                          <span className="text-left"><AutoTranslate>File Name</AutoTranslate></span>
                          <span className="text-center"><AutoTranslate>Year</AutoTranslate></span>
                          <span className="text-center"><AutoTranslate>Version</AutoTranslate></span>
                          <span className="text-center"><AutoTranslate>Size</AutoTranslate></span>
                          <span className="text-center"><AutoTranslate>Open</AutoTranslate></span>
                        </div>

                        <ul className={`divide-y divide-gray-200 ${filteredFiles.length > 5 ? "max-h-72 overflow-y-auto" : ""}`}>
                          {filteredFiles.map((file, index) => (
                            <li key={file.detailId} className="hover:bg-indigo-50 transition duration-200">
                              <div
                                className="grid items-center px-4 py-3"
                                style={{ gridTemplateColumns: "minmax(200px, 3fr) minmax(80px, 0.8fr) minmax(80px, 0.8fr) minmax(100px, 0.8fr) minmax(160px, 1.2fr)" }}
                              >
                                <div className="text-left text-gray-800 flex items-center min-w-0">
                                  <strong className="mr-2 flex-shrink-0">{index + 1}.</strong>
                                  <span className="truncate" title={file.fileName}>{file.fileName}</span>
                                </div>
                                <div className="text-center text-gray-700">{file.year}</div>
                                <div className="text-center text-gray-700">{file.version}</div>
                                <div className="text-center text-gray-700">{file.fileSizeHuman}</div>
                                <div className="flex justify-center gap-2">
                                  <button
                                    onClick={() => openFile(file)}
                                    disabled={openingFileId !== null}
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-200 whitespace-nowrap text-white
                                      ${openingFileId === file.detailId ? "bg-indigo-400 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"}`}
                                  >
                                    {openingFileId === file.detailId ? (
                                      <>
                                        <ArrowPathIcon className="h-3 w-3 animate-spin" />
                                        <AutoTranslate>Opening...</AutoTranslate>
                                      </>
                                    ) : (
                                      <>
                                        <EyeIcon className="h-3 w-3" />
                                        <AutoTranslate>View</AutoTranslate>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    onClick={() => downloadFile(file)}
                                    title="Download"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap text-white bg-gray-600 hover:bg-gray-700"
                                  >
                                    <ArrowDownTrayIcon className="h-3 w-3" />
                                    <AutoTranslate>Download</AutoTranslate>
                                  </button>
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500 mt-4 text-center">
                        <AutoTranslate>No attached files available.</AutoTranslate>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <FilePreviewModal
          isOpen={isModalOpen}
          onClose={closePreview}
          onDownload={() => selectedDocFile && downloadFile(selectedDocFile)}
          fileType={contentType}
          fileUrl={blobUrl}
          fileName={selectedDocFile?.docName}
          fileData={selectedDocFile}
        />
      </div>
    </div>
  );
};

export default OperatorManuals;