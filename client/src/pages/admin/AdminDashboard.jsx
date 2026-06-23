import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import LoadingState from '../../components/Feedback/LoadingState';
import { api } from '../../services/api';
import { HiUsers, HiBriefcase, HiCalendar, HiMegaphone, HiClipboardDocumentList, HiDocumentText, HiChartBar, HiBuildingOffice, HiCheck, HiXMark, HiUserGroup } from 'react-icons/hi2';
import { Link } from 'react-router-dom';
import { BarChart, Bar, PieChart, Pie, Cell, Legend, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import './Admin.css';

export default function AdminDashboard() {

  const { posts, jobs, events, announcements, surveys, loading } = useData();
  const { pendingCompanies, approveCompany, rejectCompany } = useAuth();

  const [analyticsData, setAnalyticsData] = useState({
    faculty: [], jobs: [], demographics: [], popularity: []
  });
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  const [placementsData, setPlacementsData] = useState({ total: 0, recent: [], acceptedByType: {} });

  // memory to save what the admin chose to analyze (default is faculty)
  const [analysisType, setAnalysisType] = useState('faculty');
  // we made this memory to save the bar details if the admin click on it 
  const [selectedDetail, setSelectedDetail] = useState(null);
  // Popularity drill-down (faculty distribution for a selected event)
  const [eventFacultyData, setEventFacultyData] = useState([]);
  const [eventFacultyLoading, setEventFacultyLoading] = useState(false);
  const [eventFacultyError, setEventFacultyError] = useState('');
  //  Demographics drill-down (faculty distribution for a selected grad year)
  const [demographicsFacultyData, setDemographicsFacultyData] = useState([]);
  const [demographicsFacultyLoading, setDemographicsFacultyLoading] = useState(false);
  const [demographicsFacultyError, setDemographicsFacultyError] = useState('');
  // memory  to control whether the Pending Companies Popup is open or closed
  const [showPendingModal, setShowPendingModal] = useState(false);

  useEffect(() => {
    if (showPendingModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    if (pendingCompanies && pendingCompanies.length === 0) {
      setShowPendingModal(false);
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [showPendingModal, pendingCompanies]);

  useEffect(() => {
    setAnalyticsLoading(true);
    setAnalyticsError('');
    Promise.all([
      api.get('/admin/analytics/posts-by-faculty'),
      api.get('/admin/analytics/jobs-by-type'),
      api.get('/admin/analytics/alumni-by-graduation-year'),
      api.get('/admin/analytics/event-popularity'),
    ]).then(([facRes, jobRes, demRes, popRes]) => {
      setAnalyticsData({
        faculty: facRes.data || [],
        jobs: jobRes.data || [],
        demographics: demRes.data || [],
        popularity: popRes.data || [],
      });
    }).catch((err) => {
      console.error(err);
      setAnalyticsError(err.message || 'Failed to load analytics');
    }).finally(() => {
      setAnalyticsLoading(false);
    });
  }, []);

  useEffect(() => {
    api.get('/jobs/analytics/placements')
      .then(res => {
        const payloadData = res.data?.data || res.data || res;
        if (payloadData && typeof payloadData.total !== 'undefined') {
          setPlacementsData({
            total: payloadData.total || 0,
            recent: payloadData.recent || [],
            acceptedByType: payloadData.acceptedByType || {} 
          });
        }
      })
      .catch(err => console.error("Failed to fetch placements:", err));
  }, []);

  useEffect(() => {
    if (analysisType !== 'popularity') {
      setEventFacultyData([]);
      setEventFacultyLoading(false);
      setEventFacultyError('');
      return;
    }

    if (!selectedDetail) {
      setEventFacultyData([]);
      setEventFacultyLoading(false);
      setEventFacultyError('');
      return;
    }

    let cancelled = false;
    setEventFacultyLoading(true);
    setEventFacultyError('');

    api.get(`/events/${selectedDetail}/attendees?limit=2000`)
      .then((res) => {
        const attendees = res.data?.data || res.data || [];
        const map = {};
        (Array.isArray(attendees) ? attendees : []).forEach((u) => {
          const fac = (typeof u?.faculty === 'string' ? u.faculty.trim() : '') || 'Unknown Faculty';
          map[fac] = (map[fac] || 0) + 1;
        });

        const data = Object.keys(map)
          .map((k) => ({ name: k, count: map[k] }))
          .sort((a, b) => b.count - a.count);

        if (!cancelled) setEventFacultyData(data);
      })
      .catch((err) => {
        if (!cancelled) setEventFacultyError(err.message || 'Failed to load attendees');
      })
      .finally(() => {
        if (!cancelled) setEventFacultyLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [analysisType, selectedDetail]);

  useEffect(() => {
    if (analysisType !== 'demographics') {
      setDemographicsFacultyData([]);
      setDemographicsFacultyLoading(false);
      setDemographicsFacultyError('');
      return;
    }

    if (!selectedDetail) {
      setDemographicsFacultyData([]);
      setDemographicsFacultyLoading(false);
      setDemographicsFacultyError('');
      return;
    }

    let cancelled = false;
    setDemographicsFacultyLoading(true);
    setDemographicsFacultyError('');

    api.get('/admin/users')
      .then((res) => {
        const usersList = res.data?.data || res.data || [];
        const map = {};
        const targetYear = String(selectedDetail);

        (Array.isArray(usersList) ? usersList : []).forEach((u) => {
          if (u.role === 'alumni' && String(u.graduationYear) === targetYear) {
            const fac = (typeof u?.faculty === 'string' ? u.faculty.trim() : '') || 'Unknown Faculty';
            map[fac] = (map[fac] || 0) + 1;
          }
        });

        const data = Object.keys(map)
          .map((k) => ({ name: k, count: map[k] }))
          .sort((a, b) => b.count - a.count);

        if (!cancelled) setDemographicsFacultyData(data);
      })
      .catch((err) => {
        if (!cancelled) setDemographicsFacultyError(err.message || 'Failed to load demographic details');
      })
      .finally(() => {
        if (!cancelled) setDemographicsFacultyLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [analysisType, selectedDetail]);

  // make an array that contains the info of the cards 
  const stats = [
    { label: 'Total Posts', value: loading?.posts ? '—' : (posts || []).length, icon: <HiDocumentText />, color: '#6366f1', link:'/feed' },
    { label: 'Job Postings', value: loading?.jobs ? '—' : (jobs || []).length, icon: <HiBriefcase />, color: '#06b6d4', link: '/admin/jobs' },
    { label: 'Events', value: loading?.events ? '—' : (events || []).length, icon: <HiCalendar />, color: '#10b981', link: '/admin/events' },
    { label: 'Announcements', value: loading?.announcements ? '—' : (announcements || []).length, icon: <HiMegaphone />, color: '#f59e0b', link: '/admin/announcements' },
    { label: 'Surveys', value: loading?.surveys ? '—' : (surveys || []).length, icon: <HiClipboardDocumentList />, color: '#ef4444', link: '/admin/surveys' },
    { label: 'Hired Alumni Through The Website', value: placementsData.total, icon: <HiUserGroup />, color: '#8b5cf6', link: '/admin/jobs' }
  ];

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6'];

  const generateChartData = () => {
    if (analysisType === 'faculty') return analyticsData.faculty;
    if (analysisType === 'jobs') return analyticsData.jobs;
    if (analysisType === 'demographics') return analyticsData.demographics;
    if (analysisType === 'popularity') {
      return [...analyticsData.popularity]
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
    }

    // timeline computed from local posts
    if (analysisType === 'timeline') {
      const dataMap = {};
      (posts || []).forEach(post => {
        // Exclude posts without faculty (e.g. admin posts)
        const faculty = typeof post.authorFaculty === 'string' ? post.authorFaculty.trim() : '';
        if (!faculty) return;
        const date = new Date(post.timestamp || post.createdAt);
        const monthYear = date.toLocaleString('default', { month: 'short', year: 'numeric' });
        dataMap[monthYear] = (dataMap[monthYear] || 0) + 1;
      });
      return Object.keys(dataMap).map(key => ({ name: key, count: dataMap[key] }));
    }
    return [];
  };

  const chartData = generateChartData();
  const isChartsLoading = analyticsLoading || (analysisType === 'timeline' && loading?.posts);

  const generatePieData = () => {
    if (!selectedDetail) return chartData;

    let pieMap = {};

    if (analysisType === 'timeline') {
      (posts || []).forEach(post => {
        const date = post.timestamp || post.createdAt ? new Date(post.timestamp || post.createdAt) : new Date();
        const monthYear = date.toLocaleString('default', { month: 'short', year: 'numeric' });
        if (monthYear === selectedDetail) {
          const fac = typeof post.authorFaculty === 'string' ? post.authorFaculty.trim() : '';
          if (!fac) return;
          pieMap[fac] = (pieMap[fac] || 0) + 1;
        }
      });
    } else if (analysisType === 'faculty') {
      (posts || []).forEach(post => {
        const fac = post.authorFaculty || 'Unknown Faculty';
        if (fac === selectedDetail) {
          const date = new Date(post.timestamp || post.createdAt).toLocaleString('default', { month: 'short' });
          pieMap[date] = (pieMap[date] || 0) + 1;
        }
      });
    } else if (analysisType === 'popularity') {
      if (eventFacultyLoading) return [{ name: 'Loading…', count: 1 }];
      if (eventFacultyError) return [{ name: 'No Data', count: 1 }];
      return eventFacultyData.length > 0 ? eventFacultyData : [{ name: 'No Data', count: 1 }];
    } else if (analysisType === 'jobs') { 

      if (selectedDetail) {
        const totalAppsForType = (jobs || [])
          .filter(j => j.type === selectedDetail)
          .reduce((sum, j) => sum + (j.applications || 0), 0);
        
        const acceptedCount = placementsData.acceptedByType?.[selectedDetail] || 0;
        const remainingCount = Math.max(0, totalAppsForType - acceptedCount);
        
        if (acceptedCount > 0) pieMap['Accepted Candidates'] = acceptedCount;
        if (remainingCount > 0) pieMap['Pending'] = remainingCount;
      }
    } else if (analysisType === 'demographics') {
      if (demographicsFacultyLoading) return [{ name: 'Loading…', count: 1 }];
      if (demographicsFacultyError) return [{ name: 'No Data', count: 1 }];
      return demographicsFacultyData.length > 0 ? demographicsFacultyData : [{ name: 'No Data', count: 1 }];
    } else {
      return chartData.length > 0 ? chartData : [{ name: 'No Data', count: 1 }];
    }

    const finalPieData = Object.keys(pieMap).map(key => ({ name: key, count: pieMap[key] })).filter(item => item.count > 0);
    return finalPieData.length > 0 ? finalPieData : [{ name: 'No Data', count: 1 }];
  };

  const pieData = generatePieData();

  // start drawing the dashboard page 
  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Admin Dashboard</h1>
      </div>

      {/* banner for pending Companies */}
      {pendingCompanies && pendingCompanies.length > 0 && (
        <div className="admin-section-card" style={{ marginBottom: '24px', borderLeft: '4px solid #f59e0b', background: '#fffbeb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#b45309', margin: '0 0 5px 0' }}>
              <HiBuildingOffice /> Action Required: Pending Approvals
            </h3>
            <p style={{ margin: 0, color: '#92400e', fontSize: '0.95rem' }}>You have <strong>{pendingCompanies.length}</strong> new company application(s) waiting for review.</p>
          </div>
          {/* button to open the Popup Modal */}
          <button 
            onClick={() => setShowPendingModal(true)} 
            className="btn btn-primary" 
            style={{ background: '#dd9311', color: '#fff', border: 'none', padding: '10px 20px' }}
          >
            Review Applications
          </button>
        </div>
      )}

    {/* make a grid to oraganize the cards in it */}
      <div className="admin-stats-grid">
        {/* we made a map to draw each card */}
        {stats.map(s => (
          // the card will be draw as a link so if the admin click on it it will make him go to the pages
          <Link to={s.link} key={s.label} className="admin-stat-card" style={{ '--accent': s.color }}>
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-info">
              <span className="stat-value">{s.value}</span>
              <span className="stat-label">{s.label}</span>
            </div>
          </Link>
        ))}
      </div>

      {/* the automated analytics & reports section */}
      <div className="admin-section-card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
          <h3><HiChartBar style={{ marginRight: '8px', color: '#6366f1' }}/> Advanced Analytics Engine</h3>
          
          {/* A dropdown list to enable admin to choose what to analyze */}
          <select 
            className="search-input" 
            value={analysisType} 
            // if the admin click on the bar more detailed analysis appear 
            onChange={(e) => {
              setAnalysisType(e.target.value);
              setSelectedDetail(null); 
            }}
            style={{ width: '280px' }}
          >
            <option value="faculty">Posts Activity by Faculty</option>
            <option value="jobs">Job Postings by Type</option>
            <option value="demographics">Alumni Demographics (Grad Year)</option>
            <option value="popularity">Events Popularity (Top 5 Registrations)</option>
            <option value="timeline">Engagement Timeline (Posts over time)</option>
          </select>
        </div>
        
        {/* Drawing the interactive graphs (Bar Chart & Pie Chart side by side) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', height: '320px', width: '100%' }}>
          {isChartsLoading ? (
            <div style={{ gridColumn: '1 / -1' }}>
              <LoadingState message="Loading analytics…" />
            </div>
          ) : analyticsError ? (
            <div style={{ gridColumn: '1 / -1', padding: '20px', textAlign: 'center', color: '#9ca3af' }}>
              {analyticsError}
            </div>
          ) : (
            <>
              {/* Bar Chart */}
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#6b7280', fontSize: 12 }} 
                    interval={0}
                    tickFormatter={(value) => (typeof value === 'string' && value.length > 12) ? `${value.substring(0, 12)}...` : value}
                  />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#6b7280' }} />
                  <Tooltip 
                    cursor={{ fill: '#f3f4f6' }} 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} 
                  />
                  <Bar 
                    dataKey="count" 
                    radius={[6, 6, 0, 0]} 
                    barSize={40}
                    minPointSize={4}
                  >
                    {/*each bar and slice be with different color*/}
                    {chartData.map((entry, index) => (
                      <Cell 
                        key={`bar-cell-${index}`} 
                        fill={COLORS[index % COLORS.length]} 
                        onClick={() => setSelectedDetail(analysisType === 'popularity' ? (entry.id || entry.eventId || entry._id || entry.name) : entry.name)} 
                        style={{ cursor: 'pointer' }} 
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              {/* Pie Chart */}
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                  //  if the admin click on another bar the pie updates
                    key={selectedDetail || 'default_pie'} 
                  // to draw the pie take the data in the pie data 
                    data={pieData} 
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    // take the count of the item we count 
                    dataKey="count"
                    animationDuration={600}
                  >
                    {/* make a loop to color each slice */}
                    {pieData.map((entry, index) => (
                      // the system go to colors arrays and take the color based on its index to make each slice with different color 
                      <Cell key={`pie-cell-${index}-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                  
                  <Legend 
                    verticalAlign="bottom" 
                    iconType="circle" 
                    wrapperStyle={{ fontSize: '0.75rem', paddingTop: '10px' }}
                    formatter={(value) => (typeof value === 'string' && value.length > 14) ? `${value.substring(0, 14)}...` : value}
                  />
                </PieChart>
              </ResponsiveContainer>
            </>
          )}

        </div>
      </div>

        {/* the other sections in the dashboard   */}
      <div className="admin-sections">
        <div className="admin-section-card">
          <h3>Recent Activity</h3>
          {/* make the section of the recent activity  */}
          <div className="activity-list">
            {(loading?.posts || loading?.events) ? (
              <LoadingState message="Loading activity…" />
            ) : (
              <>
                {(posts || []).filter(Boolean).slice(0, 5).map(post => (
                  <div key={post.id} className="activity-item">
                    <div className="activity-dot" style={{ background: '#6366f1' }} />
                    <div>
                      {/* we put who created the post and the date  */}
                      <span className="activity-text"><strong>{post?.authorName}</strong> created a post</span>
                      <span className="activity-time">{new Date(post?.timestamp).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
                {/* take recent 3 events to display it */}
                {(events || []).filter(Boolean).slice(0, 3).map(event => (
                  <div key={event.id} className="activity-item">
                    <div className="activity-dot" style={{ background: '#10b981' }} />
                    <div>
                      <span className="activity-text">Event: <strong>{event?.title}</strong></span>
                      <span className="activity-time">{event?.date}</span>
                    </div>
                  </div>
                ))}
                {(posts || []).length === 0 && (events || []).length === 0 && (
                  <div style={{ padding: '20px', color: '#9ca3af' }}>No recent activity.</div>
                )}
              </>
            )}
          </div>
        </div>
            
        {/* recent placements feed */}
        <div className="admin-section-card">
          <h3>Recent Placements </h3>
          <div className="activity-list">
            {(!placementsData.recent || placementsData.recent.filter(Boolean).length === 0) ? (
              <div style={{ padding: '20px', color: '#9ca3af' }}>No recent placements yet.</div>
            ) : (
              placementsData.recent.filter(Boolean).map(place => (
                <div key={place.id} className="activity-item">
                  <div className="activity-dot" style={{ background: '#8b5cf6' }} />
                  <div>
                    <span className="activity-text">
                      <strong>{place?.companyName}</strong> hired <strong>{place?.alumniName}</strong> as {place?.jobTitle}
                    </span>
                    <span className="activity-time">{place?.date ? new Date(place.date).toLocaleDateString() : 'Unknown Date'}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* quick actions sections */}
        <div className="admin-section-card">
          {/* we made all cards as link so If the admin click on them the sytem takes him to the page  */}
          <h3>Quick Actions</h3>
          <div className="admin-quick-actions">
            <Link to="/admin/events" className="quick-action-btn">
              <HiCalendar /> Manage Events
            </Link>
            <Link to="/admin/announcements" className="quick-action-btn">
              <HiMegaphone /> Manage Announcements
            </Link>
            <Link to="/admin/surveys" className="quick-action-btn">
              <HiClipboardDocumentList /> Manage Surveys
            </Link>
            <Link to="/admin/jobs" className="quick-action-btn">
              <HiBriefcase /> Manage Jobs
            </Link>
            <Link to="/admin/users" className="quick-action-btn">
              <HiUsers /> Manage Users
            </Link>
          </div>
        </div>
      </div>

      {/* The Full Screen Popup Modal for reviewing company applications */}
      {showPendingModal && createPortal (
        <div className="confirm-overlay" style={{ zIndex: 1000 }}>
          {/* We make the box wider and scrollable to accommodate many companies comfortably */}
          <div className="confirm-box" style={{ maxWidth: '800px', width: '90%', padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '85vh' }}>
          
            <div style={{ padding: '20px', borderBottom: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff' }}>
              <h2 style={{ margin: 0, color: '#1a1f36', fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <HiBuildingOffice style={{ color: '#f59e0b' }} /> Company Applications
              </h2>
              {/* close button */}
              <button onClick={() => setShowPendingModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', color: '#9ca3af' }}>
                <HiXMark />
              </button>
            </div>

            {/* Scrollable List of Applications */}
            <div style={{ overflowY: 'auto', padding: '20px', background: '#f9fafb', flex: 1 }}>
              {pendingCompanies.filter(Boolean).map(comp => (
                <div key={comp.id} className="pending-company-card">
                  <div className="company-details" style={{ width: '100%' }}>
                    <h4 style={{ margin: '0 0 16px 0', color: '#1a1f36', fontSize: '1.3rem', borderBottom: '1px dashed #f3f4f6', paddingBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      {comp?.companyName}
                      <span style={{ fontSize: '0.8rem', background: '#fef3c7', color: '#d97706', padding: '4px 10px', borderRadius: '12px' }}>Awaiting Review</span>
                    </h4>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.95rem', color: '#4b5563' }}>
                      <p style={{ margin: 0, background: '#f9fafb', padding: '8px 12px', borderRadius: '6px' }}><strong>HR Representative:</strong> <br/>{comp?.name}</p>
                      <p style={{ margin: 0, background: '#f9fafb', padding: '8px 12px', borderRadius: '6px' }}><strong>Corporate Email:</strong> <br/>{comp?.email}</p>
                      <p style={{ margin: 0, background: '#f9fafb', padding: '8px 12px', borderRadius: '6px' }}><strong>Phone Number:</strong> <br/>{comp?.phone || 'Not Provided'}</p>
                      <p style={{ margin: 0, background: '#f9fafb', padding: '8px 12px', borderRadius: '6px' }}><strong>Location:</strong> <br/>{comp?.location || 'Not Provided'}</p>
                      <p style={{ margin: 0, background: '#f9fafb', padding: '8px 12px', borderRadius: '6px', gridColumn: '1 / -1' }}><strong>Website / Link:</strong> <br/>{comp?.website ? <a href={comp.website} target="_blank" rel="noreferrer" style={{ color: '#0ea5e9' }}>{comp.website}</a> : 'Not Provided'}</p>
                    </div>
                  </div>
                  {/* Action Buttons with Animations */}
                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', paddingTop: '16px', borderTop: '1px solid #f3f4f6' }}>
                    <button onClick={() => approveCompany(comp.id)} className="btn btn-sm btn-approve" style={{ padding: '10px 20px', fontSize: '0.95rem', borderRadius: '8px', cursor: 'pointer' }}>
                      <HiCheck style={{ fontSize: '1.2rem' }} /> Approve Company
                    </button>
                    <button onClick={() => rejectCompany(comp.id)} className="btn btn-sm btn-reject" style={{ padding: '10px 20px', fontSize: '0.95rem', borderRadius: '8px', cursor: 'pointer' }}>
                      <HiXMark style={{ fontSize: '1.2rem' }} /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}