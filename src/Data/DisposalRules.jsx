import { useState, useEffect, useMemo, useRef } from "react";
import { IoIosArrowForward, IoIosArrowBack } from "react-icons/io";
import { PlusCircleIcon, CheckCircleIcon, PencilIcon, LockClosedIcon, LockOpenIcon } from "@heroicons/react/24/solid";
import { API_HOST, DEPAETMENT_API, BRANCH_API, CATEGORI_API, SYSTEM_ADMIN } from "../API/apiConfig";
import apiClient from "../API/apiClient";
import Popup from "../Components/Popup";
import LoadingComponent from "../Components/LoadingComponent";
import AutoTranslate from "../i18n/AutoTranslate";

// Disposal Rules - System Admin only.
// Branch/Department optional (empty = All Branches / All Departments).
// Keep period is Year + Month (stored as total months).

const emptyForm = {
  categoryId: "",
  branchId: "",
  departmentId: "",
  retainYearsPart: "",
  retainMonthsPart: "",
  description: "",
};

const DisposalRules = () => {
  const role = localStorage.getItem("role");

  const [rules, setRules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [popup, setPopup] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);
  const [toggleRule, setToggleRule] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const formRef = useRef(null);

  const showPopup = (message, type = "info") =>
    setPopup({ message, type, onClose: () => setPopup(null) });
  const errMsg = (e) => e?.response?.data?.message || e?.message || "Something went wrong";
  const asList = (res) => {
    const d = res?.data?.response || res?.data || [];
    return Array.isArray(d) ? d : [d];
  };

  const loadRules = async () => {
    const res = await apiClient.get(`${API_HOST}/Disposal/rules`);
    setRules(Array.isArray(res.data) ? res.data : []);
  };

  useEffect(() => {
    if (role !== SYSTEM_ADMIN) { setLoading(false); return; }
    (async () => {
      try {
        const [c, b] = await Promise.all([
          apiClient.get(`${CATEGORI_API}/findAll`),
          apiClient.get(`${BRANCH_API}/findAll`),
        ]);
        setCategories(asList(c));
        setBranches(asList(b));
        await loadRules();
      } catch (e) {
        showPopup(errMsg(e), "error");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line
  }, []);

  const loadDepartments = async (branchId) => {
    if (!branchId) { setDepartments([]); return; }
    try {
      setDepartments(asList(await apiClient.get(`${DEPAETMENT_API}/findByBranch/${branchId}`)));
    } catch (e) {
      setDepartments([]);
    }
  };

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const onBranchChange = async (e) => {
    const v = e.target.value;
    setForm((p) => ({ ...p, branchId: v, departmentId: "" }));
    await loadDepartments(v);
  };

  const reset = () => {
    setForm(emptyForm);
    setEditId(null);
    setDepartments([]);
  };

  const monthsOfForm = () => {
    const y = Number(form.retainYearsPart || 0);
    const m = Number(form.retainMonthsPart || 0);
    return y * 12 + m;
  };

  const payload = () => {
    const months = monthsOfForm();
    return {
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      branchId: form.branchId ? Number(form.branchId) : null,             // null = All Branches
      departmentId: form.departmentId ? Number(form.departmentId) : null, // null = All Departments
      retainMonths: months,
      retainYears: Math.max(1, Math.ceil(months / 12)),                  // backward compat
      description: form.description,
    };
  };

  const save = async () => {
    if (!form.categoryId) return showPopup("Please select a category!", "warning");
    const months = monthsOfForm();
    if (months < 1) return showPopup("Please enter keep period (Year and/or Month)!", "warning");
    if (months > 1200) return showPopup("Maximum keep period is 100 years (1200 months).", "warning");
    setSaving(true);
    try {
      if (editId) {
        await apiClient.put(`${API_HOST}/Disposal/rules/${editId}`, payload());
        showPopup("Rule updated successfully!", "success");
      } else {
        await apiClient.post(`${API_HOST}/Disposal/rules`, payload());
        showPopup("Rule added successfully!", "success");
      }
      reset();
      await loadRules();
    } catch (e) {
      showPopup(errMsg(e), "error");
    } finally {
      setSaving(false);
    }
  };

  const edit = async (r) => {
    setEditId(r.id);
    const totalMonths = r.retainMonths && r.retainMonths > 0
      ? r.retainMonths
      : (r.retainYears || 0) * 12;
    const y = Math.floor(totalMonths / 12);
    const m = totalMonths % 12;
    setForm({
      categoryId: r.categoryId || "",
      branchId: r.branchId || "",
      departmentId: r.departmentId || "",
      retainYearsPart: y > 0 ? String(y) : "",
      retainMonthsPart: m > 0 ? String(m) : "",
      description: r.description || "",
    });
    await loadDepartments(r.branchId);
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const confirmToggle = async () => {
    if (!toggleRule) return;
    setConfirmBusy(true);
    try {
      await apiClient.patch(`${API_HOST}/Disposal/rules/${toggleRule.id}/status`, { active: !toggleRule.active });
      showPopup("Rule status changed successfully!", "success");
      setToggleRule(null);
      await loadRules();
    } catch (e) {
      showPopup(errMsg(e), "error");
    } finally {
      setConfirmBusy(false);
    }
  };

  const fmtPeriod = (r) => {
    const total = r.retainMonths && r.retainMonths > 0
      ? r.retainMonths
      : (r.retainYears || 0) * 12;
    const y = Math.floor(total / 12);
    const m = total % 12;
    const parts = [];
    if (y > 0) parts.push(`${y} year(s)`);
    if (m > 0) parts.push(`${m} month(s)`);
    return parts.length ? parts.join(" ") : "-";
  };

  const filtered = useMemo(() => {
    const t = searchTerm.trim().toLowerCase();
    if (!t) return rules;
    return rules.filter((r) =>
      [r.categoryName, r.branchName, r.departmentName, r.description,
       r.active ? "active" : "inactive", r.retainYears, r.retainMonths]
        .filter((x) => x !== null && x !== undefined).join(" ").toLowerCase().includes(t));
  }, [rules, searchTerm]);

  const totalItems = filtered.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const pageRows = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const getPageNumbers = () => {
    const start = Math.floor((currentPage - 1) / 5) * 5 + 1;
    const end = Math.min(start + 4, totalPages);
    return Array.from({ length: Math.max(end - start + 1, 0) }, (_, i) => start + i);
  };

  if (loading) return <LoadingComponent />;

  if (role !== SYSTEM_ADMIN) {
    return (
      <div className="px-2-">
        <div className="title"><h1><AutoTranslate>Disposal Rules</AutoTranslate></h1></div>
        <div className="card"><AutoTranslate>You are not allowed to open this page.</AutoTranslate></div>
      </div>
    );
  }

  return (
    <div className="px-2-">
      <div className="title"><h1><AutoTranslate>Disposal Rules</AutoTranslate></h1></div>

      <div className="card">
        {popup && <Popup message={popup.message} type={popup.type} onClose={popup.onClose} />}

        <div className="mb-8">
          <div ref={formRef} className="cardLight">
            {/* Explicit grid layout so Row 1 and Row 2 always align properly */}
            <div
              className="grid grid-col-4"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                gap: "16px",
                alignItems: "end",
              }}
            >
              {/* Row 1: Category */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label><AutoTranslate>Category</AutoTranslate> <span className="text-red-500">*</span></label>
                <select name="categoryId" value={form.categoryId} onChange={onChange}>
                  <option value="">-- Select --</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              {/* Row 1: Branch */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label><AutoTranslate>Branch</AutoTranslate></label>
                <select name="branchId" value={form.branchId} onChange={onBranchChange}>
                  <option value="">All Branches</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>

              {/* Row 1: Department */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label><AutoTranslate>Department</AutoTranslate></label>
                <select name="departmentId" value={form.departmentId} onChange={onChange} disabled={!form.branchId}>
                  <option value="">All Departments</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>

              {/* Row 1: Keep for (Year & Month) */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>
                    <AutoTranslate>Keep for (Year &amp; Month)</AutoTranslate> <span className="text-red-500">*</span>
                  </span>
                  <small style={{ color: "#6b7280", fontWeight: 500 }}>
                    ({monthsOfForm()} mo)
                  </small>
                </label>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    name="retainYearsPart"
                    value={form.retainYearsPart}
                    onChange={onChange}
                    placeholder="Years"
                    style={{ width: "50%", height: 38, boxSizing: "border-box" }}
                  />
                  <input
                    type="number"
                    min="0"
                    max="11"
                    name="retainMonthsPart"
                    value={form.retainMonthsPart}
                    onChange={onChange}
                    placeholder="Months"
                    style={{ width: "50%", height: 38, boxSizing: "border-box" }}
                  />
                </div>
              </div>

              {/* Row 2: Description (column 1) */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label><AutoTranslate>Description</AutoTranslate></label>
                <input type="text" name="description" value={form.description} onChange={onChange} maxLength={255} />
              </div>

              {/* Row 2: Add / Update button (column 2, aligned with inputs) */}
              <div className="form-group" style={{ marginBottom: 0, display: "flex", alignItems: "flex-end" }}>
                <button
                  onClick={save}
                  disabled={saving}
                  style={{ height: 38 }}
                  className={`btn-primary flex items-center justify-center w-full ${saving ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  {saving ? <AutoTranslate>Saving...</AutoTranslate> : editId ? (
                    <><CheckCircleIcon className="h-5 w-5 mr-1" /> <AutoTranslate>Update</AutoTranslate></>
                  ) : (
                    <><PlusCircleIcon className="h-5 w-5 mr-1" /> <AutoTranslate>Add</AutoTranslate></>
                  )}
                </button>
              </div>

              {/* Row 2: Cancel button (column 3, only when editing) */}
              {editId && (
                <div className="form-group" style={{ marginBottom: 0, display: "flex", alignItems: "flex-end" }}>
                  <button
                    onClick={reset}
                    style={{ height: 38 }}
                    className="btn-cancel w-full"
                  >
                    <AutoTranslate>Cancel</AutoTranslate>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="data-search-wrapper">
          <div className="form-group flex items-center gap-4">
            <label htmlFor="itemsPerPage"><AutoTranslate>Show:</AutoTranslate></label>
            <select id="itemsPerPage" value={itemsPerPage}
              onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}>
              {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="form-group">
            <input type="text" placeholder="Search..." className="searchIcon" value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }} />
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th className="text-center"><AutoTranslate>SN</AutoTranslate></th>
                <th><AutoTranslate>Category</AutoTranslate></th>
                <th><AutoTranslate>Branch</AutoTranslate></th>
                <th><AutoTranslate>Department</AutoTranslate></th>
                <th><AutoTranslate>Keep for</AutoTranslate></th>
                <th><AutoTranslate>Description</AutoTranslate></th>
                <th><AutoTranslate>Status</AutoTranslate></th>
                <th className="text-center"><AutoTranslate>Edit</AutoTranslate></th>
                <th className="text-center"><AutoTranslate>Action</AutoTranslate></th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan="9" className="text-center"><AutoTranslate>No data found.</AutoTranslate></td></tr>
              ) : pageRows.map((r, i) => (
                <tr key={r.id}>
                  <td className="text-center">{(currentPage - 1) * itemsPerPage + i + 1}</td>
                  <td>{r.categoryName}</td>
                  <td>{r.branchName || "All Branches"}</td>
                  <td>{r.departmentName || "All Departments"}</td>
                  <td>{fmtPeriod(r)}</td>
                  <td>{r.description || "-"}</td>
                  <td>{r.active ? "Active" : "Inactive"}</td>
                  <td>
                    <div className="btn-center">
                      <button onClick={() => edit(r)} disabled={!r.active}
                        className={`viewBtn ${!r.active ? "opacity-50 cursor-not-allowed" : ""}`} title="Edit">
                        <PencilIcon />
                      </button>
                    </div>
                  </td>
                  <td className="text-center">
                    <button onClick={() => setToggleRule(r)} title={r.active ? "Deactivate" : "Activate"}
                      className={`p-1 rounded-full ${r.active ? "bg-green-500" : "bg-red-500"}`}>
                      {r.active
                        ? <LockOpenIcon className="h-5 w-5 text-white p-0.5" />
                        : <LockClosedIcon className="h-5 w-5 text-white p-0.5" />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="paginationWp">
          <div className="items">
            <div className="paginationText">
              <span className="text-sm text-gray-700">
                <AutoTranslate>{`Showing ${totalItems > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0} to ${Math.min(currentPage * itemsPerPage, totalItems)} of ${totalItems} entries.`}</AutoTranslate>
              </span>
              <span className="text-sm text-gray-700 mx-2">(<AutoTranslate>Pages</AutoTranslate> {totalPages})</span>
            </div>
          </div>
          <div className="items">
            <div className="paginationBtn">
              <button title={currentPage === 1 || totalPages === 0 ? "End" : "Previous"}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1 || totalPages === 0}
                className={currentPage === 1 || totalPages === 0 ? "cursor-not-allowed" : ""}>
                <IoIosArrowBack />
              </button>
              {totalPages > 0 && getPageNumbers().map((p) => (
                <button key={p} onClick={() => setCurrentPage(p)} className={currentPage === p ? "active" : ""}>{p}</button>
              ))}
              <button title={currentPage === totalPages || totalPages === 0 ? "End" : "Next"}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages || totalPages === 0}
                className={currentPage === totalPages || totalPages === 0 ? "cursor-not-allowed" : ""}>
                <IoIosArrowForward />
              </button>
            </div>
          </div>
        </div>
      </div>

      {toggleRule && (
        <div className="overlayModal">
          <div className="document-modal modal-sm">
            <div className="modal-header">
              <div className="modal-title"><h2><AutoTranslate>Confirm Status Change</AutoTranslate></h2></div>
            </div>
            <div className="modal-body">
              <div className="bodyScroller print:overflow-visible print:max-h-none">
                <p className="mb-4">
                  <AutoTranslate>Are you sure you want to</AutoTranslate>{" "}
                  {toggleRule.active ? <AutoTranslate>deactivate</AutoTranslate> : <AutoTranslate>activate</AutoTranslate>}{" "}
                  <AutoTranslate>this rule</AutoTranslate> <strong>{toggleRule.categoryName}</strong>?
                </p>
                <div className="flex justify-end gap-4">
                  <button onClick={() => setToggleRule(null)} className="btn-cancel"><AutoTranslate>Cancel</AutoTranslate></button>
                  <button onClick={confirmToggle} disabled={confirmBusy}
                    className={`btn-primary ${confirmBusy ? "opacity-50 cursor-not-allowed" : ""}`}>
                    {confirmBusy ? <AutoTranslate>Processing...</AutoTranslate> : <AutoTranslate>Confirm</AutoTranslate>}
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

export default DisposalRules;