import { useEffect, useState } from 'react';
import { api } from '../services/api';
import LoadingState from '../components/Feedback/LoadingState';
import { Link } from 'react-router-dom';
import { HiMagnifyingGlass, HiUserGroup } from 'react-icons/hi2';
import { useAuth } from '../context/AuthContext';
import './admin/Admin.css';

export default function AlumniNetwork() {
  const { user } = useAuth();
  const [alumniList, setAlumniList] = useState([]);
  const [fetching, setFetching] = useState(false);
  const [search, setSearch] = useState('');
  const [filterFaculty, setFilterFaculty] = useState('');
  const [filterGradYear, setFilterGradYear] = useState('');
  const currentYear = new Date().getFullYear();
  const gradYears = [];
  for (let y = 2025; y <= currentYear; y++) {
    gradYears.push(y);
  }

  useEffect(() => {
    setFetching(true);
    api.get('/users/alumni?limit=1000')
      .then(res => {
        const network = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        setAlumniList(network);
      })
      .catch(err => {
        console.error("Error fetching alumni:", err);
      })
      .finally(() => setFetching(false));
  }, []);

// filter to exclude the currently logged-in user from the list
  const filtered = alumniList.filter(u => {
    if (user && u.id === user.id) {
      return false;
    }

    const s = search.toLowerCase();
    const matchesSearch = 
      (u.name?.toLowerCase().includes(s)) ||
      (u.major?.toLowerCase().includes(s)) ||
      (u.faculty?.toLowerCase().includes(s));

    const matchesFaculty = filterFaculty ? u.faculty === filterFaculty : true;
    const matchesGrad = filterGradYear ? String(u.graduationYear) === String(filterGradYear) : true;

    return matchesSearch && matchesFaculty && matchesGrad;
  });

  return (
    <div className="admin-page" style={{ maxWidth: '1000px', margin: '0 auto', padding: '20px' }}>
      <div className="page-header">
        <h1>Alumni Network</h1>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '25px' }}>
        <div style={{ position: 'relative', width: '100%' }}>
          <HiMagnifyingGlass style={{ position: 'absolute', left: 18, top: '50%', transform: 'translateY(-50%)', color: '#6366f1', fontSize: '1.4rem', zIndex: 10 }} />
          <input
            style={{ 
                paddingLeft: '55px', 
                paddingRight: '20px',
                width: '100%', 
                paddingTop: '14px', 
                paddingBottom: '14px', 
                borderRadius: '12px', 
                border: '1px solid #d1d5db', 
                fontSize: '16px',
                outline: 'none',
            }}

            placeholder="Search by name, faculty, or major..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', background: '#f9fafb', padding: '15px', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
          <select value={filterFaculty} onChange={e => setFilterFaculty(e.target.value)} style={{ flex: '1', minWidth: '150px', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}>
            <option value="">All Faculties</option>
            <option value="Computer Science">Computer Science</option>
            <option value="Business Informatics">Business Informatics</option>
            <option value="Engineering">Engineering</option>
            <option value="Digital Arts">Digital Arts</option>
          </select>

          <select value={filterGradYear} onChange={e => setFilterGradYear(e.target.value)} style={{ width: '140px', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}>
            <option value="">Grad Year</option>
            {gradYears.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      <table className="admin-table">
        <thead>
          <tr>
            <th>Alumni</th>
            <th>Faculty & Graduation Year</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {fetching ? (
            <tr>
              <td colSpan={3} style={{ textAlign: 'center', padding: 40 }}>
                <LoadingState message="Loading alumni network…" />
              </td>
            </tr>
          ) : (
            filtered.map(alumni => (
              <tr key={alumni.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#e0e7ff', color: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', overflow: 'hidden' }}>
                      {alumni.profileImage || alumni.avatar ? (
                        <img src={alumni.profileImage || alumni.avatar} alt="Avatar" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                      ) : (
                        alumni.name?.charAt(0)
                      )}
                    </div>
                    <div>
                        <strong>{alumni.name}</strong>
                        {alumni.major && <div style={{ fontSize: '0.85rem', color: '#6b7280' }}>{alumni.major}</div>}
                    </div>
                  </div>
                </td>
                <td>
                  <div>{alumni.faculty || '-'}</div>
                  <div style={{ fontSize: '0.85rem', color: '#6b7280' }}>{alumni.graduationYear || '-'}</div>
                </td>
                <td>
                  <Link
                    to={`/profile/${alumni.id}`}
                    className="btn btn-sm btn-primary"
                    style={{ textDecoration: 'none', padding: '6px 12px' }}
                  >
                    View Profile
                  </Link>
                </td>
              </tr>
            ))
          )}

          {!fetching && filtered.length === 0 && (
            <tr>
              <td colSpan={3} style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                <HiUserGroup style={{ fontSize: '3rem', marginBottom: '10px', opacity: 0.5 }} />
                <p>No alumni found matching your criteria.</p>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}