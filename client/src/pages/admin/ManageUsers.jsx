import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom'; 
import { api } from '../../services/api';
import LoadingState from '../../components/Feedback/LoadingState';
import { HiTrash, HiMagnifyingGlass } from 'react-icons/hi2';
// import link to enable routing to the user's profile
import { Link } from 'react-router-dom';
//import notifications to show a success message after deletion
import { useNotifications } from '../../context/NotificationContext';
import './Admin.css';

//  Dynamically generate graduation years starting from 2025 up to the current year
const currentYear = new Date().getFullYear();
const maxYear = Math.max(currentYear, 2026); 
const GRAD_YEARS = [];
for (let year = maxYear; year >= 2025; year--) {
  GRAD_YEARS.push(year);
}


const FACULTY_MAJORS = {
  'Business Informatics': ['Business Analytics','Business Technology Management', 'Digital Marketing and E-Commerce', 'Finance', 'Accounting','Entrepreneurship and Innovation'],
  'Computer Science': ['Computer Science', 'Artificial Intelligence', 'Software Engineering', 'Data Science and Engineering', 'Cybersecurity', 'Graphics and Game Programming'],
  'Engineering': ['Mechatronics Engineering', 'Computer Engineering', 'Electronics and Communications', 'Industrial Engineering'],
  'Digital Arts': ['Animation Arts', 'User Experience Design', 'Games Design','Digital Interior Design', 'Graphic and Media Design', 'Interaction Design Arts','New Media Arts']
};

export default function ManageUsers() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const notify = useNotifications(); // NEW: Initialize notifications
  
  // memories for the advanced filters
  const [filterFaculty, setFilterFaculty] = useState('');
  const [filterMajor, setFilterMajor] = useState('');
  const [minGpa, setMinGpa] = useState('');
  const [filterGradYear, setFilterGradYear] = useState('');
  const [filterRole, setFilterRole] = useState(''); 
  
  const [fetching, setFetching] = useState(false);

  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

  // prevent background scrolling when popup is open
  useEffect(() => {
    if (confirmDialog.isOpen) {
      document.body.style.overflow = 'hidden'; 
    } else {
      document.body.style.overflow = 'unset'; 
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [confirmDialog.isOpen]);

  const requestConfirm = (title, message, action) => {
    setConfirmDialog({ isOpen: true, title, message, onConfirm: action });
  };

  const closeConfirm = () => {
    setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null });
  };

  useEffect(() => {
    setFetching(true);
    api.get('/admin/users')
      .then(res => setUsers(res.data || []))
      .catch(console.error)
      .finally(() => setFetching(false));
  }, []);

  // we made a filter to filter by the alumni name and email and the new advanced filters
  const filtered = users.filter(u => {
    if (u.role === 'company' && (u.approvalStatus === 'pending' || u.approvalStatus === 'rejected')) {
      return false;
    }
    
    // check main search (name, email, or faculty)
    const matchesSearch = 
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.faculty || '').toLowerCase().includes(search.toLowerCase());

    // Check filters (only applied if the admin typed something in them)
    const matchesFaculty = filterFaculty ? u.faculty === filterFaculty : true;
    
    // major, GPA, and Graduation Year only apply to alumni (not companies)
    const matchesMajor = filterMajor ? (u.role !== 'company' && (u.major || '').toLowerCase().includes(filterMajor.toLowerCase())) : true;
    
    const matchesGpa = minGpa ? (u.role !== 'company' && parseFloat(u.gpa) >= parseFloat(minGpa)) : true;

    //  Check if the user's grad year matches the filtered year
    const matchesGradYear = filterGradYear ? (u.role !== 'company' && String(u.graduationYear) === String(filterGradYear)) : true;

    //  Check if the user matches the selected role
    const matchesRole = filterRole ? u.role === filterRole : true;

    // the user must pass all the active filters to appear in the list
    return matchesSearch && matchesFaculty && matchesMajor && matchesGpa && matchesGradYear && matchesRole;
  });

  const handleDelete = async (id) => {
    try {
      await api.delete(`/admin/users/${id}`);
      
      setUsers(users.filter(u => u.id !== id));
      notify.success('User deleted successfully.');
    } catch (error) {
      notify.error(error.message || 'Failed to delete user.');
    }
  };

  // start drawing the page
  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Manage Users</h1>
      </div>

      {/* admin toolbar with Search and advanced filters */}
      <div className="admin-toolbar" style={{ display: 'flex', flexDirection: 'column', gap: '15px', alignItems: 'stretch' }}>
        
        {/* search bar and counter */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
          <div style={{ position: 'relative', flex: '1', minWidth: '250px' }}>
            <HiMagnifyingGlass style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
            <input
              className="search-input"
              style={{ paddingLeft: 36, width: '100%' }}
              placeholder="Search by name, email..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          {/* when we search it filter the users after searching if they are more than one user put s at the end of words user (for example 3 users) */}
          <span className="text-muted" style={{ fontWeight: 'bold' }}>
            {fetching ? 'Loading…' : `${filtered.length} user${filtered.length !== 1 ? 's' : ''}`}
          </span>
        </div>

        {/* filters panel */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', background: '#f9fafb', padding: '15px', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
          
          <select 
            value={filterRole} 
            onChange={e => setFilterRole(e.target.value)} 
            className="search-input" 
            style={{ flex: '1', minWidth: '130px' }}
          >
            <option value="">All Roles</option>
            <option value="alumni">Alumni</option>
            <option value="company">Company</option>
          </select>

          <select 
            value={filterFaculty} 
            onChange={e => {
              setFilterFaculty(e.target.value);
              setFilterMajor(''); 
            }} 
            className="search-input" 
            style={{ flex: '1', minWidth: '150px' }}
          >
            <option value="">All Faculties</option>
            <option value="Computer Science">Computer Science</option>
            <option value="Business Informatics">Business Informatics</option>
            <option value="Engineering">Engineering</option>
            <option value="Digital Arts">Digital Arts</option>
          </select>

          {filterFaculty && FACULTY_MAJORS[filterFaculty] ? (
            <select 
              value={filterMajor} 
              onChange={e => setFilterMajor(e.target.value)} 
              className="search-input" 
              style={{ flex: '1', minWidth: '150px' }}
            >
              <option value="">All Majors</option>
              {FACULTY_MAJORS[filterFaculty].map(major => (
                <option key={major} value={major}>{major}</option>
              ))}
            </select>
          ) : (
            <input 
              value={filterMajor} 
              onChange={e => setFilterMajor(e.target.value)} 
              className="search-input" 
              placeholder="Filter by Major" 
              style={{ flex: '1', minWidth: '150px' }} 
            />
          )}

          <select 
            value={filterGradYear} 
            onChange={e => setFilterGradYear(e.target.value)} 
            className="search-input" 
            style={{ width: '150px' }} 
          >
            <option value="">All Grad Years</option>
            {GRAD_YEARS.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>

          <input 
            type="number" 
            step="0.01" 
            min="0" 
            max="4" 
            value={minGpa} 
            onChange={e => setMinGpa(e.target.value)} 
            className="search-input" 
            placeholder="Min GPA (e.g. 3.0)" 
            style={{ width: '160px' }} 
          />
        </div>
      </div>

      {/* the admin table we designed to organize the users */}
      <table className="admin-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Faculty</th>
            <th>Graduation Year</th>
            <th>Role</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {/* map to display all users */}
          {fetching ? (
            <tr>
              <td colSpan={6} style={{ textAlign: 'center', padding: 40 }}>
                <LoadingState message="Loading users…" />
              </td>
            </tr>
          ) : (
            filtered.map(user => (
              <tr key={user.id}>
                <td><strong>{user.name}</strong></td>
                <td>{user.email}</td>
                <td>{user.faculty || '—'}</td>
                <td>{user.graduationYear || '—'}</td>
                {/* each role (alumni- admin) has diiferrent badge color */}
                <td><span className={`role-badge ${user.role}`}>{user.role}</span></td>
                
                {/* add actions column with view Profile and delete buttons */}
                <td>
                  {user.role !== 'admin' && (
                    <div className="action-btns" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <Link to={`/profile/${user.id}`} className="btn btn-primary" style={{ textDecoration: 'none', padding: '4px 10px', fontSize: '0.8rem', borderRadius: '6px' }}>
                        View Profile
                      </Link>
                   
                     <button className="table-action-btn delete" onClick={() => requestConfirm('Delete User', `Are you sure you want to permanently remove ${user.name}? This action cannot be undone.`, () => handleDelete(user.id))} title="Delete User">
                        <HiTrash />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))
          )}
          {!fetching && filtered.length === 0 && (
            <tr>
              <td colSpan={6} style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                No users found matching your filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* confirmation popup message */}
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