import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import LoadingState from '../../components/Feedback/LoadingState';
import { HiMagnifyingGlass, HiAcademicCap, HiChartBar, HiArrowPath } from 'react-icons/hi2';
import { Link } from 'react-router-dom';
import './Company.css';

const FACULTY_MAJORS = {
  'Business Informatics': ['Business Analytics','Business Technology Management', 'Digital Marketing and E-Commerce', 'Finance', 'Accounting','Entrepreneurship and Innovation'],
  'Computer Science': ['Computer Science', 'Artificial Intelligence', 'Software Engineering', 'Data Science and Engineering', 'Cybersecurity', 'Graphics and Game Programming'],
  'Engineering': ['Mechatronics Engineering', 'Computer Engineering', 'Electronics and Communications', 'Industrial Engineering'],
  'Digital Arts': ['Animation Arts', 'User Experience Design', 'Games Design','Digital Interior Design', 'Graphic and Media Design', 'Interaction Design Arts','New Media Arts']
};

// Automatically get the faculties from the object keys
const EUI_FACULTIES = Object.keys(FACULTY_MAJORS);

export default function AlumniDirectory() {
  const [inputs, setInputs] = useState({ skill: '', faculty: '', major: '', minGpa: '', sortBy: 'gpa-desc' });
  const [filteredAlumni, setFilteredAlumni] = useState([]);
  const [searched, setSearched] = useState(false);
  const [fetching, setFetching] = useState(false);

  // Load default list on mount
  useEffect(() => {
    setFetching(true);
    api.get('/users/alumni')
      .then(res => { setFilteredAlumni(res.data || []); setSearched(true); })
      .catch(console.error)
      .finally(() => setFetching(false));
  }, []);

  const handleSearch = () => {
    setFetching(true);
    const params = new URLSearchParams();
    if (inputs.faculty) params.set('faculty', inputs.faculty);
    if (inputs.major) params.set('major', inputs.major);
    if (inputs.skill) params.set('skill', inputs.skill);
    if (inputs.minGpa) params.set('minGpa', inputs.minGpa);
    if (inputs.sortBy) params.set('sortBy', inputs.sortBy);

    api.get(`/users/alumni?${params.toString()}`)
      .then(res => { setFilteredAlumni(res.data || []); setSearched(true); })
      .catch(console.error)
      .finally(() => setFetching(false));
  };

  const handleClear = () => {
    const resetState = { skill: '', faculty: '', major: '', minGpa: '', sortBy: 'gpa-desc' };
    setInputs(resetState);
    setFetching(true);
    api.get('/users/alumni')
      .then(res => setFilteredAlumni(res.data || []))
      .catch(console.error)
      .finally(() => setFetching(false));
  };

  // Start drawing the page
  return (
    <div className="directory-page" style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <div className="directory-header" style={{ marginBottom: '30px' }}>
        <h1 style={{ color: '#1a1f36', fontSize: '2rem', margin: '0 0 8px' }}>Talent Directory</h1>
        <p style={{ color: '#6b7280', margin: 0 }}>Discover and recruit top EUI alumni based on skills, GPA, and faculty.</p>
      </div>
      <div className="filter-panel" style={{ background: '#fff', padding: '20px', borderRadius: '16px', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '30px' }}>
        {/* skills input box to search*/}
        <div className="filter-group" style={{ flex: '1', minWidth: '200px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#4b5563', marginBottom: '6px' }}>Search Skills</label>
          <div style={{ position: 'relative' }}>
            <HiMagnifyingGlass style={{ position: 'absolute', left: '12px', top: '10px', color: '#9ca3af', fontSize: '1.2rem' }} />
            <input 
              type="text" 
              placeholder="e.g. React, Data Analysis" 
              value={inputs.skill} 
              // update the memory 
              onChange={(e) => setInputs({...inputs, skill: e.target.value})}
              style={{ width: '100%', padding: '10px 10px 10px 40px', border: '1px solid #d1d5db', borderRadius: '8px' }}
            />
          </div>
        </div>

        {/* faculty Dropdown List */}
        <div className="filter-group" style={{ flex: '1', minWidth: '150px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#4b5563', marginBottom: '6px' }}>Faculty</label>
          <select 
            value={inputs.faculty} 
            onChange={(e) => setInputs({...inputs, faculty: e.target.value, major: ''})}
            style={{ width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '8px', background: '#fff' }}
          >
            <option value="">All Faculties</option>
            {EUI_FACULTIES.map(fac => (
              <option key={fac} value={fac}>{fac}</option>
            ))}
          </select>
        </div>

        <div className="filter-group" style={{ flex: '1', minWidth: '150px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#4b5563', marginBottom: '6px' }}>Major</label>
          <select 
            value={inputs.major} 
            onChange={(e) => setInputs({...inputs, major: e.target.value})}
            disabled={!inputs.faculty} // Disable if no faculty is selected
            style={{ 
              width: '100%', 
              padding: '10px', 
              border: '1px solid #d1d5db', 
              borderRadius: '8px', 
              background: inputs.faculty ? '#fff' : '#f9fafb', // Gray out if disabled
              color: inputs.faculty ? '#000' : '#9ca3af',
              cursor: inputs.faculty ? 'pointer' : 'not-allowed'
            }}
          >
            <option value="">{inputs.faculty ? 'All Majors' : 'Select Faculty First'}</option>
            {inputs.faculty && FACULTY_MAJORS[inputs.faculty]?.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        {/* min GPA input box */}
        <div className="filter-group" style={{ width: '100px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#4b5563', marginBottom: '6px' }}>Min GPA</label>
          <input 
            type="number" 
            step="0.01" 
            min="0" 
            max="4" 
            placeholder="e.g. 3.0" 
            value={inputs.minGpa} 
            onChange={(e) => setInputs({...inputs, minGpa: e.target.value})}
            style={{ width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '8px' }}
          />
        </div>

        {/* Sort By dropdown list */}
        <div className="filter-group" style={{ width: '140px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#4b5563', marginBottom: '6px' }}>Sort By</label>
          <select 
            value={inputs.sortBy} 
            onChange={(e) => setInputs({...inputs, sortBy: e.target.value})}
            style={{ width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '8px', background: '#fff' }}
          >
            <option value="gpa-desc">Highest GPA</option>
            <option value="year-desc">Recent Graduates</option>
          </select>
        </div>

        {/* search and clear Buttons  */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            onClick={handleSearch}
            style={{ background: '#6366f1', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <HiMagnifyingGlass /> Search
          </button>
          <button 
            onClick={handleClear}
            style={{ background: '#f3f4f6', color: '#4b5563', border: '1px solid #d1d5db', padding: '10px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
            title="Reset Filters"
          >
            <HiArrowPath />
          </button>
        </div>
      </div>

      {/* we made thisn counter to count how many alumni matched the search */}
      <div style={{ marginBottom: '20px', color: '#6b7280', fontWeight: '500' }}>
        {fetching ? 'Loading…' : `Found ${filteredAlumni.length} candidates`}
      </div>

      {/* we made grid to arrange the alumni cards side by side */}
      <div className="alumni-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
        
        {/* loop over the filtered list and draw a card for each alumni */}
        {fetching ? (
          <div style={{ gridColumn: '1 / -1' }}>
            <LoadingState message="Loading candidates…" />
          </div>
        ) : (
          filteredAlumni.map(alumni => (
          <div key={alumni.id} style={{ background: '#fff', borderRadius: '16px', padding: '20px', border: '1px solid #e5e7eb', boxShadow: '0 4px 6px rgba(0,0,0,0.02)', display: 'flex', flexDirection: 'column' }}>
            
            {/* card profile image and name */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '16px' }}>
              <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: '#e0e7ff', color: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', fontWeight: 'bold', overflow: 'hidden' }}>
                {(alumni.profileImage || alumni.avatar) ? <img src={alumni.profileImage || alumni.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (alumni.name ? alumni.name.charAt(0) : 'U')}
              </div>
              <div>
                <h3 style={{ margin: '0 0 4px 0', fontSize: '1.1rem', color: '#1a1f36' }}>{alumni.name}</h3>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#6b7280' }}>{alumni.jobTitle ? `${alumni.jobTitle} at ${alumni.company}` : 'EUI Alumni'}</p>
              </div>
            </div>

            {/*card faculty and GPA stats */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px', fontSize: '0.9rem', color: '#4b5563' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <HiAcademicCap style={{ color: '#6366f1' }} /> {alumni.faculty}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <HiChartBar style={{ color: '#10b981' }} /> GPA: <span style={{ background: '#d1fae5', color: '#065f46', padding: '2px 8px', borderRadius: '12px', fontWeight: 'bold' }}>{alumni.gpa || 'N/A'}</span>
              </div>
            </div>

            {/* Skills section */}
            <div style={{ marginBottom: '20px', flexGrow: 1 }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#9ca3af', marginBottom: '8px', textTransform: 'uppercase' }}>Top Skills</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {alumni.skills && alumni.skills.length > 0 ? (
                  alumni.skills.slice(0, 3).map((skill, index) => (
                    <span key={index} style={{ background: '#f3f4f6', color: '#374151', fontSize: '0.8rem', padding: '4px 10px', borderRadius: '12px' }}>{skill}</span>
                  ))
                ) : (
                  <span style={{ color: '#9ca3af', fontSize: '0.85rem' }}>No skills listed</span>
                )}
                {alumni.skills && alumni.skills.length > 3 && (
                  <span style={{ background: '#eef2ff', color: '#4f46e5', fontSize: '0.8rem', padding: '4px 10px', borderRadius: '12px', fontWeight: 'bold' }}>+{alumni.skills.length - 3}</span>
                )}
              </div>
            </div>

            {/* link to view this specific alumni's profile */}
            <Link to={`/profile/${alumni.id}`} style={{ display: 'block', textAlign: 'center', width: '100%', padding: '10px', background: '#6366f1', color: '#fff', textDecoration: 'none', borderRadius: '8px', fontWeight: '600', transition: 'background 0.2s' }}>
              View Full Profile
            </Link>
            
          </div>
          ))
        )}

        {/* if there is no alumni found after the search */}
        {!fetching && searched && filteredAlumni.length === 0 && (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px', color: '#6b7280', background: '#fff', borderRadius: '16px', border: '1px solid #e5e7eb' }}>
            <HiMagnifyingGlass style={{ fontSize: '3rem', color: '#d1d5db', marginBottom: '10px' }} />
            <h3>No candidates found</h3>
            <p>Try adjusting your filters and click Search again.</p>
          </div>
        )}

      </div>
    </div>
  );
}