// to make a memory to save the job filter type the user chose 
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
// bring user info to know if he can apply 
import { useAuth } from '../context/AuthContext';
// to bring job funs 
import { useData } from '../context/DataContext';
import { useNotifications } from '../context/NotificationContext';
import LoadingState from '../components/Feedback/LoadingState';
import { HiBriefcase, HiClock, HiMagnifyingGlass, HiMapPin, HiCheckCircle } from 'react-icons/hi2';
// format the date to be readable 
import { format } from 'date-fns';
// import Link to make the company name clickable
import { Link } from 'react-router-dom';
import './JobPostings.css';

// Make Jobposting fun
export default function JobPostings() {
  // export current user info 
  const { user } = useAuth();
  const { jobs, applyToJob, appliedJobIds, userApplications, loading } = useData();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [applyingById, setApplyingById] = useState({});
  const [selectedJobId, setSelectedJobId] = useState(null);
  const notify = useNotifications();

  const isLoading = loading?.jobs;

  const normalizedSearch = search.trim().toLowerCase();
  const filtered = jobs.filter((job) => {
    const matchesType = filter === 'all' ? true : job.type === filter;
    const matchesSearch = !normalizedSearch
      || job.title?.toLowerCase().includes(normalizedSearch)
      || job.postedBy?.toLowerCase().includes(normalizedSearch);

    return matchesType && matchesSearch;
  });
  const selectedJob = jobs.find(job => job.id === selectedJobId) || null;

  const handleApply = async (jobId) => {
    setApplyingById(prev => ({ ...prev, [jobId]: true }));
    try {
      await applyToJob(jobId);
      notify.success('Application submitted successfully.');
    } catch (err) {
      notify.error(err.message || 'Failed to apply to job');
    } finally {
      setApplyingById(prev => ({ ...prev, [jobId]: false }));
    }
  };

  const openJobDetails = (jobId) => setSelectedJobId(jobId);
  const closeJobDetails = () => setSelectedJobId(null);

  useEffect(() => {
    if (selectedJob) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [selectedJob]);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        closeJobDetails();
      }
    };

    if (selectedJob) {
      window.addEventListener('keydown', handleEscape);
    }

    return () => window.removeEventListener('keydown', handleEscape);
  }, [selectedJob]);

  // made a badge color that take the job typr and give each type a special color 
  const typeBadgeClass = (type) => {
    const map = { 'Full-time': 'badge-green', 'Part-time': 'badge-blue', 'Contract': 'badge-orange', 'Internship': 'badge-purple' };
    // if there is no job type return gran color
    return map[type] || 'badge-gray';
  };

  // start drawing the page 
  return (
    <div className="jobs-page">
      <div className="page-header">
        <div>
          <h1>Job Postings</h1>
          <p>Discover opportunities shared by the alumni office</p>
        </div>
      </div>

      <div className="jobs-toolbar">
        <div className="jobs-search">
          <HiMagnifyingGlass className="jobs-search-icon" />
          <input
            className="jobs-search-input"
            type="search"
            placeholder="Search by job title or poster..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search job postings by title or poster"
          />
        </div>
      </div>

      {/* make filter buttons */}
      <div className="jobs-filters">
        {/* make a map on the types and display each in a button  */}
        {['all', 'Full-time', 'Part-time', 'Contract', 'Internship'].map(f => (
          // if user click on the filter nutton it become active and its color changes to blue 
          <button key={f} className={`filter-btn ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
            {/* if the its all display it in the button All */}
            {f === 'all' ? 'All' : f}
          </button>
        ))}
      </div>
      
      {/* we made a grid to order it beside each other */}
      <div className="jobs-grid">
        {isLoading ? (
          <div style={{ gridColumn: '1 / -1' }}>
            <LoadingState message="Loading job postings…" />
          </div>
        ) : (
          <>
            {/* we made a map on the filtered Jobs to display each Job on nthe screen */}
            {filtered.map(job => {
              // calculate if the date of the job app deadline not exceed current date 
              const isPastDeadline = job.deadline && new Date(job.deadline) < new Date();
              const isApplying = !!applyingById[job.id];
              const userApp = userApplications.find(app => app.jobId === job.id);
              const applicationStatus = userApp?.status || null;
              
              // we check if the job was posted by the actual company
              // if Admin posted it, job.postedBy is "Admin Name", but job.company is "Amazon" (Not Equal -> No Link)
              // if Company posted it, job.postedBy is "Sony", and job.company is "Sony" (Equal -> Create Link!)
              const isPostedByCompanyAccount = job.company === job.postedBy;
              const companyProfileId = isPostedByCompanyAccount ? (job.postedByUserId || job.authorId || job.userId) : null;
              
              const source = job.jobSource || 'company';

              return (
                // we made a card for each jib
                <div
                  key={job.id}
                  className="job-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => openJobDetails(job.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openJobDetails(job.id);
                    }
                  }}
                >
                  <div className="job-card-header">
                    <h3>
                      {job.title}
                      {source === 'company' && <span className="source-badge source-company"> Partner Company</span>}
                      {source === 'internal' && <span className="source-badge source-internal"> EUI Opportunity</span>}
                      {source === 'external' && <span className="source-badge source-external"> External Link</span>}
                    </h3>

                    {/* Apply button appear only if the user is alumni  */}
                    {user?.role === 'alumni' && (
                      source === 'external' ? (
                        <button className="btn btn-sm btn-external" onClick={(e) => { e.stopPropagation(); window.open(job.externalLink, '_blank'); }}>
                          Apply Externally
                        </button>
                      ) : appliedJobIds.includes(job.id) ? (
                        // if yes display status badge (Accepted/Applied) and not display apply button
                        <span className="applied-badge" style={{ background: applicationStatus === 'accepted' ? '#dcfce7' : '#e0e7ff', color: applicationStatus === 'accepted' ? '#166534' : '#4f46e5' }}>
                          <HiCheckCircle /> {applicationStatus === 'accepted' ? 'Accepted' : 'Applied'}
                        </span>
                      ) : isPastDeadline ? (
                        // if deadline passed display disabled closed button
                        <button className="btn btn-sm" disabled style={{ opacity: 0.6, cursor: 'not-allowed', background: '#9ca3af', border: 'none' }} onClick={(e) => e.stopPropagation()}>
                          Closed
                        </button>
                      ) : (
                        // if no display apply button 
                        <button className="btn btn-sm" disabled={isApplying} onClick={(e) => {
                          e.stopPropagation();
                          handleApply(job.id);
                        }}>
                          {isApplying ? 'Applying…' : 'Apply'}
                        </button>
                      )
                    )}
                  </div>
                  
                  {/* company name is a clickable link routing to the company profile only if it has a real account */}
                  <p className="job-company">
                    {source === 'internal' && job.department ? (
                      <span style={{ color: '#4f46e5', fontWeight: 'bold' }}>EUI - {job.department}</span>
                    ) : companyProfileId && source === 'company' ? (
                      <Link to={`/profile/${companyProfileId}`} style={{ color: '#4f46f1', textDecoration: 'none', fontWeight: 'bold' }} title="View Company Profile" onClick={(e) => e.stopPropagation()}>
                        {job.company}
                      </Link>
                    ) : (
                      <span style={{ color: '#4f46e5', fontWeight: 'bold' }}>{job.company}</span>
                    )}
                  </p>

                  <div className="job-details">
                    <span><HiMapPin /> {job.location}</span>
                    {/* display job type with its color and with the icon */}
                    <span><HiBriefcase /> <span className={`badge ${typeBadgeClass(job.type)}`}>{job.type}</span></span>
                  </div>
                  {/* if there are job requirements display it  */}
                  <p className="job-description">{summarizeText(job.description)}</p>
                  {job.requirements && (
                    <div className="job-requirements">
                      <strong>Requirements:</strong>
                      <p>{summarizeText(job.requirements, 100)}</p>
                    </div>
                  )}
                  <div className="job-footer">
                    <span className="job-posted">Posted by {job.postedBy}</span>
                    {/* display no of applications if not external*/}
                    {source !== 'external' && (
                      <span className="job-applications">{job.applications || 0} application{(job.applications || 0) !== 1 ? 's' : ''}</span>
                    )}
                    {/* if there is a deadline for application format the date  */}
                    {job.deadline && source !== 'external' && (
                      <span className="job-deadline"><HiClock /> Deadline: {format(new Date(job.deadline), 'MMM d, yyyy')}</span>
                    )}
                  </div>
                </div>
              );
            })}
            {/* if when the user filter there was no job with that filter */}
            {filtered.length === 0 && (
              <div className="empty-state">
                <HiBriefcase className="empty-icon" />
                <p>{normalizedSearch || filter !== 'all' ? 'No job postings match your search' : 'No job postings found'}</p>
              </div>
            )}
          </>
        )}
      </div>

        {selectedJob && createPortal(
          <div className="job-modal-overlay" onClick={closeJobDetails}>
            <div className="job-modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby={`job-modal-title-${selectedJob.id}`}>
              <button type="button" className="job-modal-close" onClick={closeJobDetails} aria-label="Close job details">
                &times;
              </button>
              <JobDetailsCard
                job={selectedJob}
                user={user}
                appliedJobIds={appliedJobIds}
                applicationStatus={userApplications.find(app => app.jobId === selectedJob.id)?.status || null}
                isApplying={!!applyingById[selectedJob.id]}
                onApply={handleApply}
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

  function summarizeText(text, maxLength = 140) {
    const value = (text || '').trim();
    if (value.length <= maxLength) return value;
    return `${value.slice(0, maxLength).trimEnd()}…`;
  }

  export function JobDetailsCard({ job, user, appliedJobIds, applicationStatus, isApplying, onApply }) {
    const isPastDeadline = job.deadline && new Date(job.deadline) < new Date();
    const isPostedByCompanyAccount = job.company === job.postedBy;
    const companyProfileId = isPostedByCompanyAccount ? (job.postedByUserId || job.authorId || job.userId) : null;
    const description = (job.description || '').trim() || 'No description provided.';
    const requirements = (job.requirements || '').trim();
    const source = job.jobSource || 'company';

    return (
      <div className="job-modal-content">
        <div className="job-modal-header">
          <div>
            <div className="job-modal-eyebrow">Job posting</div>
            <h3 id={`job-modal-title-${job.id}`}>
              {job.title}
              {source === 'company' && <span className="source-badge source-company">🏢 Partner Company</span>}
              {source === 'internal' && <span className="source-badge source-internal">🎓 EUI Opportunity</span>}
              {source === 'external' && <span className="source-badge source-external">🔗 External Link</span>}
            </h3>
            <p className="job-modal-company">
              {source === 'internal' && job.department ? (
                <span>EUI - {job.department}</span>
              ) : companyProfileId && source === 'company' ? (
                <Link to={`/profile/${companyProfileId}`} onClick={(e) => e.stopPropagation()}>
                  {job.company}
                </Link>
              ) : (
                <span>{job.company}</span>
              )}
            </p>
          </div>
          <div className="job-modal-badge">
            <HiBriefcase /> {job.type}
          </div>
        </div>

        <div className="job-modal-meta">
          <span><HiMapPin /> {job.location}</span>
          {job.deadline && source !== 'external' && <span><HiClock /> Deadline: {format(new Date(job.deadline), 'MMM d, yyyy')}</span>}
          {source !== 'external' && <span>{job.applications || 0} application{(job.applications || 0) !== 1 ? 's' : ''}</span>}
        </div>

        <p className="job-modal-description">{description}</p>

        {requirements && (
          <div className="job-modal-block">
            <strong>Requirements</strong>
            <p>{requirements}</p>
          </div>
        )}

        <div className="job-modal-actions">
          {user?.role === 'alumni' && (
            source === 'external' ? (
              <button className="btn btn-sm btn-external" onClick={() => window.open(job.externalLink, '_blank')}>
                Apply Externally ↗
              </button>
            ) : appliedJobIds.includes(job.id) ? (
              <span className="applied-badge" style={{ background: applicationStatus === 'accepted' ? '#dcfce7' : '#e0e7ff', color: applicationStatus === 'accepted' ? '#166534' : '#4f46e5' }}>
                <HiCheckCircle /> {applicationStatus === 'accepted' ? 'Accepted' : 'Applied'}
              </span>
            ) : isPastDeadline ? (
              <button className="btn btn-sm" disabled style={{ opacity: 0.6, cursor: 'not-allowed', background: '#9ca3af', border: 'none' }}>
                Closed
              </button>
            ) : (
              <button className="btn btn-sm" disabled={isApplying} onClick={() => onApply(job.id)}>
                {isApplying ? 'Applying…' : 'Apply'}
              </button>
            )
          )}
        </div>
      </div>
    );
  }