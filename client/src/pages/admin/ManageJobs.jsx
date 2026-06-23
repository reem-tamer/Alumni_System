import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useNotifications } from '../../context/NotificationContext';
import LoadingState from '../../components/Feedback/LoadingState';
import { api } from '../../services/api';
import { HiTrash, HiPlus, HiPencilSquare, HiXMark, HiBuildingOffice, HiAcademicCap, HiGlobeAlt } from 'react-icons/hi2';
import { JobDetailsCard } from '../JobPostings';
import './Admin.css';

export default function ManageJobs() {
  const { user } = useAuth();
  const { jobs, addJob, updateJob, deleteJob, loading } = useData();
  const notify = useNotifications();
  const isLoading = loading?.jobs;
  const [activeTab, setActiveTab] = useState('company');

  const [applicantsMap, setApplicantsMap] = useState({});
  const [applicantsLoadingByJobId, setApplicantsLoadingByJobId] = useState({});
  const [applicantsErrorByJobId, setApplicantsErrorByJobId] = useState({});
  const [acceptingApplicationId, setAcceptingApplicationId] = useState(null);
  
  // we made this memory that control the apperance of the create job box , its default valur is false
  const [showForm, setShowForm] = useState(false);
  // we made this memory to save the id of the job we weiting now or if the id is null this mean we are creating new job
  const [editingJobId, setEditingJobId] = useState(null);
  const [viewApplicantsJobId, setViewApplicantsJobId] = useState(null);
  
  //  to save the Job ID that the admin wants to view details for
  const [selectedJobId, setSelectedJobId] = useState(null);
  const selectedJob = jobs.find(j => j.id === selectedJobId) || null;

  // this memory save what the user write in the job info
  const [form, setForm] = useState({
    title: '',
    company: '',
    location: '',
    type: 'Full-time',
    jobSource: 'internal', 
    externalLink: '',
    department: '',
    description: '',
    requirements: '',
    deadline: '',
  });

  const [saving, setSaving] = useState(false);

  // Confirmation Modal System-
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

  //  Prevent body scrolling when confirmation dialog or Job Details modal is open
  useEffect(() => {
    if ( confirmDialog.isOpen || selectedJobId) {
      document.body.style.overflow = 'hidden'; 
    } else {
      document.body.style.overflow = 'unset'; 
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [confirmDialog.isOpen, selectedJobId]);

  const requestConfirm = (title, message, action) => {
    setConfirmDialog({ isOpen: true, title, message, onConfirm: action });
  };

  const closeConfirm = () => {
    setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null });
  };
 
  // we made this fun to remove the content of the job if user successfully save or post the job
  const resetForm = () => {
    setForm({ title: '', company: '', department: '', location: '', type: 'Full-time', jobSource: 'internal', externalLink: '', description: '', requirements: '', deadline: '' });
    setEditingJobId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const payload = { ...form };
      
      // Auto-fill company and location for Internal Jobs
      if (payload.jobSource === 'internal') {
        payload.company = 'Egypt University of Informatics (EUI)';
        payload.location = 'EUI Campus';
      } 
      // Auto-fill missing required fields for External Jobs
      else if (payload.jobSource === 'external') {
        payload.location = 'External / Remote';
        if (!payload.description || !payload.description.trim()) {
          payload.description = 'External job opportunity. Please visit the external link for more details.';
        }
        payload.requirements = ''; // Remove requirements as requested
      }

      if (editingJobId) {
        await updateJob(editingJobId, payload);
        notify.success('Job posting updated successfully.');
      } else {
        await addJob({ ...payload, postedBy: user?.name || 'Admin' });
        notify.success('Job posting created successfully.');
      }
      resetForm();
    } catch (err) {
      notify.error(`Failed to save job: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  // thif fun works only when the admin click on the edit button 
// it tales the old job posting info and put its id in editing memory  and copy the content of it and put it in the text box so the admin can edit it 
  const startEdit = (job) => {
    setEditingJobId(job.id);
    setForm({
      title: job.title,
      company: job.company,
      department: job.department || '',
      location: job.location,
      type: job.type,
      jobSource: job.jobSource || 'company',
      externalLink: job.externalLink || '',
      description: job.description,
      requirements: job.requirements || '',
      deadline: job.deadline || '',
    });
    setShowForm(true);
  };

  const getApplicantsForJob = (jobId) => applicantsMap[jobId] || [];

  const handleViewApplicants = (jobId) => {
    setViewApplicantsJobId(jobId);
    if (applicantsMap[jobId] || applicantsLoadingByJobId[jobId]) return;

    setApplicantsLoadingByJobId(prev => ({ ...prev, [jobId]: true }));
    setApplicantsErrorByJobId(prev => ({ ...prev, [jobId]: '' }));

    api.get(`/jobs/${jobId}/applicants`)
      .then(res => setApplicantsMap(prev => ({ ...prev, [jobId]: res.data || [] })))
      .catch((err) => {
        setApplicantsErrorByJobId(prev => ({ ...prev, [jobId]: err.message || 'Failed to load applicants' }));
        notify.error(err.message || 'Failed to load applicants');
      })
      .finally(() => setApplicantsLoadingByJobId(prev => ({ ...prev, [jobId]: false })));
  };

  //  filter jobs based on active tab
  const displayedJobs = jobs.filter(j => {
    const source = j.jobSource || 'company';
    if (activeTab === 'company') return source === 'company';
    if (activeTab === 'internal') return source === 'internal';
    return source === 'external';
  });

  // start drawing the page 
  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Manage Job Postings</h1>
        <button className="btn btn-primary" onClick={() => {
           // if the adding job form  is opened it display the cancel button and if the admin click on cancel it clear the form
          if (showForm) {
            resetForm();
         // if the form was closed the system display the job and the add job button
          } else {
            setForm(prev => ({ ...prev, jobSource: 'internal' })); // Default to internal for admin
            setShowForm(true);
          }
        }}>
          <HiPlus /> {showForm ? 'Cancel' : 'Add Job Posting'}
        </button>
      </div>

      {/* admin tabs */}
      {!showForm && (
        <div className="admin-tabs">
          <button className={`admin-tab-btn ${activeTab === 'company' ? 'active' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }} onClick={() => setActiveTab('company')}>
            <HiBuildingOffice style={{ fontSize: '1.2rem' }} /> Company Jobs
          </button>
          <button className={`admin-tab-btn ${activeTab === 'internal' ? 'active' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }} onClick={() => setActiveTab('internal')}>
            <HiAcademicCap style={{ fontSize: '1.2rem' }} /> EUI Internal Jobs
          </button>
          <button className={`admin-tab-btn ${activeTab === 'external' ? 'active' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }} onClick={() => setActiveTab('external')}>
            <HiGlobeAlt style={{ fontSize: '1.2rem' }} /> External Links
          </button>
        </div>
      )}

        {/* the job form  */}
        {/* the system display the form only if the admin click on add job so the showcreate value become true   */}
      {showForm && (
        <form className="admin-create-card" onSubmit={handleSubmit}>
           {/* we made an if condition to chack whether we are crateing an new job or editing old one and based on that change the title of the form */}
          <h3 className="admin-form-title">{editingJobId ? 'Edit Job Posting' : 'Create Job Posting'}</h3>
          <div className="admin-create-grid two-col">
            
            {/* source selection */}
            <div className="admin-field full" style={{ display: 'flex', flexDirection: 'row', gap: '20px', alignItems: 'center', background: '#f9fafb', padding: '10px 15px', borderRadius: '8px' }}>
              <label style={{ margin: 0 }}>Job Source:</label>
              <label style={{ cursor: 'pointer', fontWeight: 'normal' }}>
                <input type="radio" name="jobSource" value="internal" checked={form.jobSource === 'internal'} onChange={() => setForm(prev => ({ ...prev, jobSource: 'internal', externalLink: '' }))} style={{ marginRight: '6px' }} />
                EUI Internal
              </label>
              <label style={{ cursor: 'pointer', fontWeight: 'normal' }}>
                <input type="radio" name="jobSource" value="external" checked={form.jobSource === 'external'} onChange={() => setForm(prev => ({ ...prev, jobSource: 'external' }))} style={{ marginRight: '6px' }} />
                External Link
              </label>
            </div>

            <div className="admin-field full">
              {/* make the text boxes for the content of the form and link them to the memory to save what the admin write */}
              <label>Job Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Frontend Developer"
              />
              {form.jobSource === 'internal' && (
              <div className="admin-field full">
                <label>Department / Faculty *</label>
                <input
                  required
                  value={form.department}
                  onChange={(e) => setForm(prev => ({ ...prev, department: e.target.value }))}
                  placeholder="e.g. IT Department, Faculty of Engineering, HR..."
                />
              </div>
            )}
            </div>

            {/* show external link Input if external is selected */}
            {form.jobSource === 'external' && (
              <div className="admin-field full">
                <label>External Application Link *</label>
                <input
                  required
                  type="url"
                  value={form.externalLink}
                  onChange={(e) => setForm(prev => ({ ...prev, externalLink: e.target.value }))}
                  placeholder="e.g. https://linkedin.com/jobs/..."
                />
              </div>
            )}

            {/* Hide Company field if it is internal EUI job because it is already in EUI itself*/}
            {form.jobSource !== 'internal' && (
              <div className="admin-field">
                <label>Company *</label>
                <input
                  required
                  value={form.company}
                  onChange={(e) => setForm(prev => ({ ...prev, company: e.target.value }))}
                  placeholder="Company name"
                />
              </div>
            )}

            {/* Hide Location field if it is internal or external */}
            {form.jobSource === 'company' && (
              <div className="admin-field">
                <label>Location *</label>
                <input
                  required
                  value={form.location}
                  onChange={(e) => setForm(prev => ({ ...prev, location: e.target.value }))}
                  placeholder="e.g. Cairo, Egypt"
                />
              </div>
            )}

            <div className="admin-field">
              <label>Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm(prev => ({ ...prev, type: e.target.value }))}
              >
                <option>Full-time</option>
                <option>Part-time</option>
                <option>Contract</option>
                <option>Internship</option>
              </select>
            </div>

            <div className="admin-field">
              <label>Application Deadline</label>
              <input
                type="date"
                value={form.deadline || ''}
                onChange={(e) => setForm(prev => ({ ...prev, deadline: e.target.value }))}
              />
            </div>

            <div className="admin-field full">
              {/* description is not required for external jobs */}
              <label>Description {form.jobSource !== 'external' && '*'}</label>
              <textarea
                required={form.jobSource !== 'external'}
                rows={4}
                value={form.description}
                onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Job description"
              />
            </div>

            {/* hide requirements field completely if it is an external Job */}
            {form.jobSource !== 'external' && (
              <div className="admin-field full">
                <label>Requirements</label>
                <textarea
                  rows={3}
                  value={form.requirements}
                  onChange={(e) => setForm(prev => ({ ...prev, requirements: e.target.value }))}
                  placeholder="Key requirements"
                />
              </div>
            )}
          </div>

          {/* the buttons */}
          <div className="admin-create-actions">
            <button type="button" className="btn btn-secondary" onClick={resetForm}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : (editingJobId ? 'Save Changes' : 'Create Job')}
            </button>
          </div>
        </form>
      )}

      {/* the table we made in the design file to organize all job posts in it  */}
      {!showForm && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Company</th>
              <th>Location</th>
              <th>Type</th>
              <th>Posted By</th>
              {activeTab !== 'external' && <th>Applications</th>}
              <th>Deadline</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {/* we made a map to loop over the job to display each */}
            {displayedJobs.map(job => (
              <tr key={job.id}>
                <td><strong>{job.title}</strong></td>
                <td>{job.company}</td>
                <td>{job.location}</td>
                {/* make different color badges to defferent job tyoes */}
                <td><span className={`badge badge-${job.type === 'Full-time' ? 'green' : job.type === 'Part-time' ? 'blue' : job.type === 'Contract' ? 'orange' : 'purple'}`}>{job.type}</span></td>
                <td>{job.postedBy}</td>
                
                {activeTab !== 'external' && (
                  <td>
                    {/*when admin click on the candidtaes button, we save this job's ID into the memory to open its applicants popup */}
                    <button className="btn btn-sm" style={{ background: '#e0e7ff', color: '#4f46e5', border: 'none', fontWeight: 'bold' }} onClick={() => handleViewApplicants(job.id)}>
                      {/* It prints the number of applicants  */}
                      {job.applications || 0} Candidates
                    </button>
                  </td>
                )}

                <td>{job.deadline || '—'}</td>
                <td>
                  {/* edit button */}
                  <div className="action-btns" style={{ alignItems: 'center' }}>
                    
                    {/* view details text button */}
                    <button 
                      type="button"
                      onClick={() => setSelectedJobId(job.id)} 
                      style={{ background: 'none', border: 'none', color: '#6366f1', fontSize: '0.85rem', fontWeight: '600', cursor: 'pointer', textDecoration: 'underline', padding: '0', marginRight: '8px' }}
                      title="View job details"
                    >
                      View Details
                    </button>
                    
                    {/* hide the edit button if the job is a company job */}
                    {job.jobSource !== 'company' && (
                      <button className="action-btn edit" onClick={() => startEdit(job)} title="Edit">
                        <HiPencilSquare />
                      </button>
                    )}
                    {/* delete button and iink it the confirmation */}
                    <button className="action-btn" onClick={() => requestConfirm('Delete Job Posting', 'Are you sure you want to delete this job posting? This action cannot be undone.', () => deleteJob(job.id))} title="Delete">
                      <HiTrash />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {isLoading && (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                  Loading job postings…
                </td>
              </tr>
            )}
            {/* if there are no jobs */}
            {!isLoading && displayedJobs.length === 0 && (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                  No job postings found in this category
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      {/* The applicants list popup window (using portal to overlay the entire screen) */}
      {viewApplicantsJobId && createPortal (
        <div className="confirm-overlay">
          <div className="confirm-box" style={{ maxWidth: '550px', padding: '0', overflow: 'hidden', textAlign: 'left' }}>
            <div style={{ padding: '20px', borderBottom: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, color: '#1a1f36' }}>Job Applicants</h3>
              <button onClick={() => setViewApplicantsJobId(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem', color: '#9ca3af' }}><HiXMark /></button>
            </div>
            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
              {/* Check if there are any applicants to display */}
              {applicantsLoadingByJobId[viewApplicantsJobId] ? (
                <LoadingState message="Loading applicants…" />
              ) : applicantsErrorByJobId[viewApplicantsJobId] ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#9ca3af' }}>
                  Failed to load applicants.
                </div>
              ) : getApplicantsForJob(viewApplicantsJobId).length > 0 ? (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {/* Map over the applicants and draw a row for each one */}
                  {getApplicantsForJob(viewApplicantsJobId).map(application => {
                    const applicant = application?.applicant || {};
                    const applicantId = applicant?.id || application?.applicantId;
                    const avatarSrc = applicant?.profileImage || applicant?.avatar;
                    const job = jobs.find(j => j.id === viewApplicantsJobId);
                    const isJobPostedByAdmin = job?.postedByUserId === user?.id;

                    return (
                      <li key={application.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '15px 20px', borderBottom: '1px solid #f3f4f6' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                          <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#e0e7ff', color: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', overflow: 'hidden' }}>
                            {avatarSrc ? <img src={avatarSrc} alt="" style={{width: '100%', height: '100%', objectFit: 'cover'}}/> : (applicant?.name || 'U').charAt(0)}
                          </div>
                          <div style={{ textAlign: 'left' }}>
                            <strong style={{ display: 'block', color: '#1a1f36', fontSize: '0.95rem' }}>{applicant?.name || 'Unknown User'}</strong>
                            <span style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                              {applicant?.faculty || '—'} • GPA: {typeof applicant?.gpa === 'number' ? applicant.gpa : 'N/A'}
                            </span>
                            <div style={{ marginTop: '6px' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'flex-start', padding: '3px 10px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: application.status === 'accepted' ? '#dcfce7' : application.status === 'rejected' ? '#fee2e2' : '#fef3c7', color: application.status === 'accepted' ? '#166534' : application.status === 'rejected' ? '#991b1b' : '#92400e' }}>
                                {application.status || 'pending'}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-end' }}>
                          {isJobPostedByAdmin && application.status !== 'accepted' ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleAcceptApplicant(viewApplicantsJobId, application)}
                              disabled={acceptingApplicationId === application.id}
                              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                            >
                              {acceptingApplicationId === application.id ? 'Accepting…' : 'Accept'}
                            </button>
                          ) : null}
                          {/* Show status badge for company-posted jobs */}
                          {!isJobPostedByAdmin && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: application.status === 'accepted' ? '#dcfce7' : application.status === 'rejected' ? '#fee2e2' : '#fef3c7', color: application.status === 'accepted' ? '#166534' : application.status === 'rejected' ? '#991b1b' : '#92400e' }}>
                              {application.status || 'pending'}
                            </span>
                          )}
                          <div style={{ display: 'flex', gap: '8px' }}>
                            {applicantId ? (
                              <Link to={`/profile/${applicantId}`} className="btn btn-primary btn-sm" style={{ textDecoration: 'none', padding: '6px 12px', fontSize: '0.8rem' }}>View Profile</Link>
                            ) : (
                              <span className="btn btn-primary btn-sm" style={{ textDecoration: 'none', padding: '6px 12px', fontSize: '0.8rem', opacity: 0.6, pointerEvents: 'none' }}>User not found</span>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                  // if there is no applications
                <div style={{ padding: '40px', textAlign: 'center', color: '#9ca3af' }}>No one has applied to this job yet.</div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* tyeh confirmation window*/}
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

      {/*  job details modal for admin */}
      {selectedJobId && selectedJob && createPortal(
        <div className="job-modal-overlay" onClick={() => setSelectedJobId(null)}>
          <div className="job-modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="job-modal-close" onClick={() => setSelectedJobId(null)}>&times;</button>
            {/* Reusing the JobDetailsCard component! user={user} ensures it hides apply buttons for admins */}
            <JobDetailsCard job={selectedJob} user={user} appliedJobIds={[]} />
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}