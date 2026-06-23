import { useState, useEffect } from 'react'; 
import { createPortal } from 'react-dom'; 
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
// Import api and LoadingState to fetch and show applicants
import { api } from '../../services/api';
import LoadingState from '../../components/Feedback/LoadingState';
import { useNotifications } from '../../context/NotificationContext';
// Import Link to go to applicant profile
import { Link } from 'react-router-dom';
// Added HiEye and HiXMark icons for the applicants popup
import { HiTrash, HiPlus, HiPencilSquare, HiBriefcase, HiEye, HiXMark } from 'react-icons/hi2';
// use the same design file of the admin jobs here
import '../admin/Admin.css'; 

//  export the Company Jobs fun
export default function CompanyJobs() {
  //to know who is the user of the system?
  const { user } = useAuth();
  // get job functions and the full list of jobs
  const { jobs, addJob, updateJob, deleteJob } = useData();
  // Initialize notifications
  const notify = useNotifications();
  
  // CHANGED: We changed this to filter by "company" instead of "postedBy". 
  // This ensures the HR sees ALL jobs for their company, even if an Admin posted it!
  const myCompanyJobs = jobs.filter(job => job.company === user?.companyName);
  
  const [showForm, setShowForm] = useState(false);
  // we made this memory to know which job we are editing
  const [editingJobId, setEditingJobId] = useState(null);
  // we made this memory to store what the company writes in the job form fields
  const [form, setForm] = useState({ title: '',location: '',type: 'Full-time',description: '',requirements: '',deadline: '',});

  // memory for the delete confirmation popup window
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

  // Memories for the Applicant Tracking System (ATS) Popup
  const [viewingApplicantsFor, setViewingApplicantsFor] = useState(null); // Stores the job we are viewing
  const [applicantsList, setApplicantsList] = useState([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);
  const [acceptingApplicationId, setAcceptingApplicationId] = useState(null);

  // use effect to stop background scrolling when popup is open
  useEffect(() => {
    if (confirmDialog.isOpen || viewingApplicantsFor) {
      document.body.style.overflow = 'hidden'; 
    } else {
      document.body.style.overflow = 'unset'; 
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [confirmDialog.isOpen, viewingApplicantsFor]);

  const requestConfirm = (title, message, action) => {
    setConfirmDialog({ isOpen: true, title, message, onConfirm: action });
  };

  const closeConfirm = () => {
    setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null });
  };
 
  // resetform fun to empty the form and close it
  const resetForm = () => {
    setForm({ title: '', location: '', type: 'Full-time', description: '', requirements: '', deadline: '' });
    setEditingJobId(null);
    setShowForm(false);
  };

  // runs when the company clicks post job or Save 
  const handleSubmit = (e) => {
    e.preventDefault(); 

    // If the company is editing an old job
    if (editingJobId) {
      updateJob(editingJobId, {
        ...form,
        // keep the company name on this job
        company: user?.companyName, 
        authorId: user?.id
      });
      resetForm();
      return;
    }

    // If the company is creating a new job
    addJob({
      ...form,
    //   put the company name on this job
      company: user?.companyName,
      postedBy: user?.companyName, 
      authorId: user?.id
    });
    resetForm();
  };

  // when company edits
  const startEdit = (job) => {
    setEditingJobId(job.id);
    setForm({
      title: job.title,
      location: job.location,
      type: job.type,
      description: job.description,
      requirements: job.requirements || '',
      deadline: job.deadline || '',
    });
    setShowForm(true);
  };

  // Function to open the modal and fetch applicants from backend
  const handleViewApplicants = async (job) => {
    setViewingApplicantsFor(job);
    setLoadingApplicants(true);
    try {
      // Connects to your actual backend endpoint to grab candidates
      const res = await api.get(`/jobs/${job.id}/applicants`);
      
      // Securely extract the Array regardless of how Axios is configured!
      let candidates = [];
      if (Array.isArray(res.data)) {
          candidates = res.data; // If the interceptor unwraps the object
      } else if (res.data && Array.isArray(res.data.data)) {
          candidates = res.data.data; // If the standard Axios response is used
      }
      
      setApplicantsList(candidates);
    } catch (err) {
      notify.error("Failed to load applicants.");
      console.error(err);
    } finally {
      setLoadingApplicants(false);
    }
  };

  const handleAcceptApplicant = async (application) => {
    if (!viewingApplicantsFor || acceptingApplicationId) return;

    setAcceptingApplicationId(application.id);
    try {
      const res = await api.patch(
        `/jobs/${viewingApplicantsFor.id}/applicants/${application.id}/accept`
      );
      const updatedApplication = res?.data?.application || res?.data?.data?.application;

      if (updatedApplication?.id) {
        setApplicantsList(prev =>
          prev.map(item => (item.id === updatedApplication.id ? updatedApplication : item))
        );
      }

      notify.success('Candidate accepted successfully.');
    } catch (err) {
      notify.error(err.message || 'Failed to accept candidate.');
    } finally {
      setAcceptingApplicationId(null);
    }
  };

//   start drawing the page
  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Manage Jobs</h1>
        <p>Post and manage job opportunities for EUI Alumni</p>
        
        {/* the buttons of the pages eaither cancel or post new page based on if the company add new job or no */}
        <button className="btn btn-primary" onClick={() => {
          if (showForm) resetForm();
          else setShowForm(true);
        }}>
          <HiPlus /> {showForm ? 'Cancel' : 'Post New Job'}
        </button>
      </div>

      {/* when the company edit or create a job form */}
      {showForm && (
        <form className="admin-create-card" onSubmit={handleSubmit}>
          <h3 className="admin-form-title">{editingJobId ? 'Edit Job Posting' : 'Post a New Job'}</h3>
          
          <div className="admin-create-grid two-col">
            <div className="admin-field full">
              <label>Job Title *</label>
              <input required value={form.title} onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))} placeholder="e.g. Frontend Developer" />
            </div>

            <div className="admin-field">
              <label>Location *</label>
              <input required value={form.location} onChange={(e) => setForm(prev => ({ ...prev, location: e.target.value }))} placeholder="e.g. Cairo, Egypt or Remote" />
            </div>

            <div className="admin-field">
              <label>Employment Type</label>
              <select value={form.type} onChange={(e) => setForm(prev => ({ ...prev, type: e.target.value }))}>
                <option>Full-time</option>
                <option>Part-time</option>
                <option>Contract</option>
                <option>Internship</option>
              </select>
            </div>

            <div className="admin-field">
              <label>Application Deadline</label>
              <input type="date" value={form.deadline} onChange={(e) => setForm(prev => ({ ...prev, deadline: e.target.value }))} />
            </div>

            <div className="admin-field full">
              <label>Description *</label>
              <textarea required rows={4} value={form.description} onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))} placeholder="Describe the job role and responsibilities..." />
            </div>

            <div className="admin-field full">
              <label>Requirements</label>
              <textarea rows={3} value={form.requirements} onChange={(e) => setForm(prev => ({ ...prev, requirements: e.target.value }))} placeholder="List the required skills and qualifications..." />
            </div>
          </div>

          <div className="admin-create-actions">
            <button type="button" className="btn btn-secondary" onClick={resetForm}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editingJobId ? 'Save Changes' : 'Post Job'}</button>
          </div>
        </form>
      )}

      {/* we made a table to arrange the company's posted jobs */}
      <table className="admin-table">
        <thead>
          <tr>
            <th>Job Title</th>
            <th>Location</th>
            <th>Type</th>
            <th>Applications</th>
            <th>Deadline</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {/* map over the company's jobs to displlay*/}
          {myCompanyJobs.map(job => (
            <tr key={job.id}>
              <td><strong>{job.title}</strong></td>
              <td>{job.location}</td>
              {/* Color badges based on job type */}
              <td><span className={`badge badge-${job.type === 'Full-time' ? 'green' : job.type === 'Part-time' ? 'blue' : job.type === 'Contract' ? 'orange' : 'purple'}`}>{job.type}</span></td>
              
              {/* Clickable button to view candidates popup */}
              <td>
                <button 
                  className="btn btn-sm btn-secondary" 
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#e0e7ff', color: '#4f46e5', border: 'none' }}
                  onClick={() => handleViewApplicants(job)}
                >
                  <HiEye /> <strong>{job.applications || 0}</strong> Candidates
                </button>
              </td>

              <td>{job.deadline || 'No Deadline'}</td>
              <td>
                <div className="action-btns">
                  <button className="action-btn edit" onClick={() => startEdit(job)} title="Edit">
                    <HiPencilSquare />
                  </button>
                  <button className="action-btn" onClick={() => requestConfirm('Delete Job', 'Are you sure you want to remove this job posting?', () => deleteJob(job.id))} title="Delete">
                    <HiTrash />
                  </button>
                </div>
              </td>
            </tr>
          ))}
          
          {/* if the company has not posted any jobs yet */}
          {myCompanyJobs.length === 0 && (
            <tr>
              <td colSpan={6} style={{ textAlign: 'center', color: '#9ca3af', padding: '60px 20px' }}>
                <HiBriefcase style={{ fontSize: '3rem', marginBottom: '10px', opacity: 0.5 }} />
                <p>You haven't posted any jobs yet.</p>
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* The Candidate (ATS) Popup Window */}
      {viewingApplicantsFor && createPortal(
        <div className="confirm-overlay" style={{ zIndex: 1000 }}>
          <div className="confirm-box" style={{ maxWidth: '650px', width: '90%', padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '85vh' }}>
            
            {/* Header of Modal */}
            <div style={{ padding: '20px', borderBottom: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff' }}>
              <h3 style={{ margin: 0, color: '#1a1f36', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <HiBriefcase style={{ color: '#4f46e5' }}/> Applicants for: {viewingApplicantsFor.title}
              </h3>
              <button onClick={() => setViewingApplicantsFor(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', color: '#9ca3af' }}>
                <HiXMark />
              </button>
            </div>

            {/* List of Candidates */}
            <div style={{ overflowY: 'auto', padding: '20px', background: '#f9fafb', flex: 1 }}>
              {loadingApplicants ? (
                <div style={{ padding: '40px 0' }}><LoadingState message="Loading candidates..." /></div>
              ) : applicantsList.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#6b7280', padding: '40px 0' }}>
                  No candidates have applied for this job yet.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {applicantsList.map(app => (
                    <div key={app.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px', background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#e0e7ff', color: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '1.1rem' }}>
                          {app.applicant?.avatar ? <img src={app.applicant.avatar} alt="avatar" style={{width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover'}}/> : app.applicant?.name?.charAt(0) || 'U'}
                        </div>
                        <div style={{ textAlign: 'left' }}>
                          <strong style={{ display: 'block', fontSize: '1.05rem', color: '#111827' }}>{app.applicant?.name || 'Unknown User'}</strong>
                          <span style={{ fontSize: '0.85rem', color: '#6b7280' }}>{app.applicant?.email}</span>
                            <div style={{ fontSize: '0.8rem', color: '#6366f1', marginTop: '2px' }}>{app.applicant?.faculty || 'N/A'} • GPA: {app.applicant?.gpa || '-'}</div>
                            <div style={{ marginTop: '6px' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, background: app.status === 'accepted' ? '#dcfce7' : app.status === 'rejected' ? '#fee2e2' : '#fef3c7', color: app.status === 'accepted' ? '#166534' : app.status === 'rejected' ? '#991b1b' : '#92400e' }}>
                                {app.status || 'pending'}
                              </span>
                            </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-end' }}>
                        {app.status !== 'accepted' ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => handleAcceptApplicant(app)}
                            disabled={acceptingApplicationId === app.id}
                            style={{ textDecoration: 'none' }}
                          >
                            {acceptingApplicationId === app.id ? 'Accepting…' : 'Accept'}
                          </button>
                        ) : (
                          <span className="btn btn-sm btn-primary" style={{ textDecoration: 'none', opacity: 0.75, pointerEvents: 'none' }}>
                            Accepted
                          </span>
                        )}

                        {/* View Profile Button for the Company HR */}
                        <Link to={`/profile/${app.applicant?.id}`} className="btn btn-sm btn-primary" style={{ textDecoration: 'none' }}>
                          View Profile
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* The confirmation popup window for deletion */}
      {confirmDialog.isOpen && createPortal (
        <div className="confirm-overlay">
          <div className="confirm-box">
            <h3>{confirmDialog.title}</h3>
            <p>{confirmDialog.message}</p>
            <div className="confirm-actions">
              <button className="btn btn-secondary" onClick={closeConfirm}>Cancel</button>
              <button className="btn btn-danger" onClick={() => { confirmDialog.onConfirm(); closeConfirm(); }}>
                Yes, Delete
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}