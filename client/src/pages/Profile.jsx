import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useNotifications } from '../context/NotificationContext';
import LoadingState from '../components/Feedback/LoadingState';
import { api } from '../services/api';
import { HiPencil, HiCheck, HiXMark, HiAcademicCap, HiBriefcase, HiEnvelope, HiPhone, HiMapPin, HiCalendar, HiTrash, HiStar, HiChartBar, HiGlobeAlt, HiUser, HiBuildingOffice } from 'react-icons/hi2';
import './Profile.css';

const faculties = ['Business Informatics', 'Computer Science', 'Digital Arts', 'Engineering'];

const majorsByFaculty = {
  'Business Informatics': [
    'Business Analytics',
    'Business Technology Management',
    'Digital Marketing and E-Commerce',
    'Finance',
    'Accounting',
    'Entrepreneurship and Innovation'
  ],
  Engineering: [
    'Electronics and Communication',
    'Computer Engineering',
    'Mechatronics Engineering',
    'Industrial Engineering',
  ],
  'Computer Science': [
    'Computer Science',
    'Data Science and Engineering',
    'Artificial Intelligence',
    'CyberSecurity',
    'Software Engineering',
    'Graphics and Game Programming'
  ],
  'Digital Arts': [
    'Games Design',
    'User Experience Design',
    'Graphic and Media Design',
    'Interaction Design Arts',
    'Digital Interior Design',
    'Animation Arts',
    'New Media Arts'
  ],
};

const currentYear = new Date().getFullYear();
const maxYear = currentYear > 2025 ? currentYear : 2025;
const graduationYears = Array.from({ length: maxYear - 2024 }, (_, i) => maxYear - i);

// we made this fun to transform the date to format (## hours ago, ## days ago , ## weeks ago) like facebook
function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// Skills the user can choose from 
const Availableskills = [
  "JavaScript", "Python", "React.js", "Node.js", "SQL", "MongoDB",
  "Data Analysis", "Machine Learning", "Business Intelligence", "Tableau", "Excel", "Simulation","HR","Data visualization","Microsoft office"
  ,"critical Thinking","Problem-Solving","leadership","Project Management", "Agile Methodologies", "Scrum",
  "Digital Marketing", "SEO", "UI/UX Design", "Figma",
  "C++", "Java", "C#", "Data Engineering", "Cloud Computing", "AWS"
];

export default function Profile() {
  const { userId } = useParams();
  const { user: currentUser, updateProfile } = useAuth();
  const { posts, jobs, deletePost, deleteJob, loading } = useData();
  const notify = useNotifications();

  // Tri-state:
  // - undefined: not loaded yet
  // - null: not found / failed
  // - object: loaded user
  const [fetchedUser, setFetchedUser] = useState(undefined);
  const [fetchingUser, setFetchingUser] = useState(false);

  // State to control whether to show all posts or just the latest 3
  const [showAllPosts, setShowAllPosts] = useState(false);

  const isViewingOtherUser = Boolean(userId) && String(userId) !== String(currentUser?.id);

  useEffect(() => {
    if (isViewingOtherUser) {
      setFetchingUser(true);
      setFetchedUser(undefined);
      api.get(`/users/${userId}`)
        .then(res => setFetchedUser(res.data?.user || res.data))
        .catch(() => setFetchedUser(null))
        .finally(() => setFetchingUser(false));
    } else {
      setFetchedUser(undefined);
      setFetchingUser(false);
    }
  }, [isViewingOtherUser, userId]);

  const displayUser = isViewingOtherUser ? fetchedUser : currentUser;
  const isOwner = !userId || String(userId) === String(currentUser?.id);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => (displayUser ? { ...displayUser } : {}));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState(null);

  useEffect(() => {
    if (displayUser) setForm({ ...displayUser });
    else setForm({});
  }, [displayUser]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    };
  }, [avatarPreviewUrl]);

  // make a filter on all posts in the system and extract only the posts that have the user id
  const myPosts = posts.filter(p => p.authorId === displayUser?.id);
  const isLoadingPosts = loading?.posts;
  const postsCountLabel = isLoadingPosts ? '…' : myPosts.length;
  
  // Logic to slice the array if we only want to show 3 posts
  const displayedPosts = showAllPosts ? myPosts : myPosts.slice(0, 3);

  //  Unified the logic so the Profile only shows jobs belonging to the company name
  const myJobs = (jobs || []).filter(j => j.company === displayUser?.companyName);
  const isLoadingJobs = loading?.jobs;
  const jobsCountLabel = isLoadingJobs ? '…' : myJobs.length;

  const handleSave = async () => {
    if (!isOwner) return;
    if (saving) return;
    setFormError('');

    // Client-side validation for alumni fields
    if (displayUser.role === 'alumni') {
      // Email validation
      if (!form.email || !form.email.trim()) {
        setFormError('Email is required.');
        return;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(form.email.trim())) {
        setFormError('Please enter a valid email address.');
        return;
      }

      // Faculty validation
      if (!form.faculty || !form.faculty.trim()) {
        setFormError('Faculty is required.');
        return;
      }

      // Major validation
      if (!form.major || !form.major.trim()) {
        setFormError('Major is required.');
        return;
      }

      // Graduation year validation
      if (!form.graduationYear) {
        setFormError('Graduation year is required.');
        return;
      }
      const gradYear = Number(form.graduationYear);
      if (!Number.isFinite(gradYear) || gradYear < 2025 || gradYear > maxYear) {
        setFormError(`Graduation year must be between 2025 and ${maxYear}.`);
        return;
      }

      // GPA validation
      if (form.gpa === '' || form.gpa === null || form.gpa === undefined) {
        setFormError('GPA is required.');
        return;
      }
      const gpaVal = Number(form.gpa);
      if (!Number.isFinite(gpaVal) || gpaVal < 0 || gpaVal > 4) {
        setFormError('GPA must be between 0 and 4.');
        return;
      }
    }

    // Client-side validation for company email
    if (displayUser.role === 'company') {
      if (!form.email || !form.email.trim()) {
        setFormError('Email is required.');
        return;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(form.email.trim())) {
        setFormError('Please enter a valid email address.');
        return;
      }
    }

    setSaving(true);
    let updatedUser;

    try {
      const profileUpdate = {
        name: form.name,
        bio: form.bio,
        phone: form.phone,
        location: form.location,
        jobTitle: form.jobTitle,
        company: form.company,
        companyName: form.companyName,
        website: form.website, 
        skills: form.skills,
        achievements: form.achievements,
        linkedin: form.linkedin,
      };

      // Include email for alumni and company
      if (displayUser.role === 'alumni' || displayUser.role === 'company') {
        profileUpdate.email = form.email;
      }

      // Include alumni-specific fields
      if (displayUser.role === 'alumni') {
        profileUpdate.faculty = form.faculty;
        profileUpdate.major = form.major;
        profileUpdate.graduationYear = form.graduationYear;
        profileUpdate.gpa = form.gpa;
      }

      const res = await api.patch('/users/me', profileUpdate);
      updatedUser = res.data?.user || res.data;
    } catch (err) {
      const serverMsg = err.response?.data?.error?.message || err.message;
      notify.error(`Failed to save profile: ${serverMsg}`);
      setSaving(false);
      return;
    }

    if (avatarFile) {
      try {
        const formData = new FormData();
        formData.append('image', avatarFile);
        const avatarRes = await api.postForm('/users/me/avatar', formData);
        updatedUser = avatarRes.data?.user || avatarRes.data;

        setAvatarFile(null);
        setAvatarPreviewUrl(null);
      } catch (err) {
        updateProfile(updatedUser);
        notify.error(`Profile saved, but avatar upload failed: ${err.message}`);
        setSaving(false);
        return;
      }
    }

    updateProfile(updatedUser);
    setEditing(false);
    setFormError('');
    notify.success('Profile saved successfully.');
    setSaving(false);
  };

  // we made this fun to cancel what user wrote if he chose cancel editing
  const handleCancel = () => {
    // so we return the form memory to the origin user info begore editing
    setForm(displayUser ? { ...displayUser } : {});
    setAvatarFile(null);
    setAvatarPreviewUrl(null);
    setFormError('');
    // then close the editing mode
    setEditing(false);
  };

  // memory to save the skill search 
  const [skillSearch, setSkillSearch] = useState('');
  const [showSkillDropdown, setShowSkillDropdown] = useState(false);

  // we amde that fun to handle the selected skill 
  const handleAddSelectedSkill = (skill) => {
    // to make sure the user not select same skill again
    if (!form.skills?.includes(skill)) {
      setForm({ ...form, skills: [...(form.skills || []), skill] });
    }
    // clear the seach bar after the user choose the skill
    setSkillSearch('');
    setShowSkillDropdown(false);
  };

  // fun to enable the alumni to change his profile pic 
  const handleProfileImageChange = (e) => {
    if (!isOwner) return; // extra protection
    const file = e.target.files[0];
    if (file) {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
      const previewUrl = URL.createObjectURL(file);
      setAvatarFile(file);
      setAvatarPreviewUrl(previewUrl);
      // when user load it it will be saved in the user info
      setForm((prev) => ({ ...prev, profileImage: previewUrl }));
    }
  };

  // confirmation message
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null });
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

  // Render guards (MUST come after all hooks)
  const showUserLoading = isViewingOtherUser && (fetchingUser || fetchedUser === undefined);
  const showUserNotFound = isViewingOtherUser && !fetchingUser && fetchedUser === null;

  if (showUserLoading) {
    return (
      <div className="profile-page">
        <LoadingState message="Loading user…" />
      </div>
    );
  }

  if (showUserNotFound) {
    return (
      <div className="profile-page">
        <div style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>
          User not found
        </div>
      </div>
    );
  }

  if (!displayUser) {
    return (
      <div className="profile-page">
        <LoadingState message="Loading profile…" />
      </div>
    );
  }

  // start drawing the page
  return (
    <div className="profile-page">  
    {/* make a banner like the facebook wallpaper */}
      <div className="profile-banner">
        <div className="profile-banner-gradient" />
      </div>
      {/* the profile main the the all page content */}
      <div className="profile-main">
        {/* the container that contains user info */}
        <div className="profile-info-section">
          {/* the container that contains the user profile pic */}
          <div className="profile-avatar-container">
            {/*to display user pic if he puts it or the first charcter of his name */}
            <div className="profile-avatar">
              {(editing ? form.profileImage : displayUser.profileImage) ? (
                <img src={editing ? form.profileImage : displayUser.profileImage} alt="Profile" className="avatar-image" />
              ) : (
                displayUser.role === 'company' ? displayUser?.companyName?.charAt(0) : displayUser?.name?.charAt(0)
              )}
            </div>
            
            {/* if the user in the edit mode we but th enutton of the edit of the pic (Protected by isOwner) */}
            {editing && isOwner && (
              <label className="edit-avatar-btn" title="Change Profile Picture">
                <input type="file" accept="image/*" hidden onChange={handleProfileImageChange} />
                <HiPencil />
              </label>
            )}
          </div>
        
          {/* the header contains the name and the bio */}
          <div className="profile-header">
            {/* we make a horizontol row to put the name beside the edit profile button */}
            <div className="profile-name-row">
              {/* if the user in editing mode draw in screen input box so user can write in it */}
              {editing && isOwner ? (
                <input className="profile-name-input" value={displayUser.role === 'company' ? form.companyName : form.name} onChange={e => {
                  if (displayUser.role === 'company') setForm({...form, companyName: e.target.value});
                  else setForm({...form, name: e.target.value});
                }} />
                // if not in editing mode make the defauld mode (watching profile)
              ) : (
                // draw the user name 
                <h1>{displayUser.role === 'company' ? displayUser.companyName : displayUser.name}</h1>
              )}
             
              {/* if the user not in editing mode, display an edit profile button and go to the editing mode (Protected by isOwner) */}
              {isOwner && (
                !editing ? (
                  <button className="edit-profile-btn" onClick={() => setEditing(true)}>
                    {/* put a pencil icon and the label  */}
                    <HiPencil /> Edit Profile
                  </button>
                  // if the user in editing mode display save and cancel buttons
                ) : (
                  <div className="edit-actions">
                    <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
                      <HiCheck /> {saving ? 'Saving…' : 'Save'}
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={handleCancel}><HiXMark /> Cancel</button>
                  </div>
                )
              )}
            </div>
            
            {/* if we are in editing mode in bio make a big input box  */}
            {editing && isOwner ? (
              <textarea
                className="profile-bio-input"
                // make the box 2 raw hight 
                rows={2}
                //  a explantion text appear to user before writing 
                placeholder={displayUser.role === 'company' ? "Write a short description about your company..." : "Write a short bio..."}
                // link the value (what user wrote) with the form memory 
                value={form.bio || ''}
                // update the memory on each letter be written 
                onChange={e => setForm({...form, bio: e.target.value})}
              />
              // if the user not in editing mode display the bio as text 
              // if there is no bio, display a text " no bio yet"
            ) : ( 
              <p className="profile-bio">{displayUser.bio || (displayUser.role === 'company' ? 'No company description yet.' : 'No bio yet.')}</p>
            )}
          </div>
          {displayUser.role !== 'company' && (
            <>
              {/* Achievements card */}
              <div className="profile-card">
                <h3><HiAcademicCap /> Achievements</h3>
                {/* check if the user in editing mode */}
                {editing && isOwner ? (
                  <div className="achievements-edit-list">
                    {/* make a map on the achivements that was saved in the memory and if there the achivement list is empty make it an empty list to avoid errors */}
                    {(form.achievements || []).map((ach, index) => (
                      // we made a box for each achivement and gave each achivement a unique key 
                      <div key={index} className="achievement-edit-item">
                        <input
                        // starting with the achive.. title
                          type="text"
                          placeholder="Achievement Title"
                          // link this title with the same achivement 
                          value={ach.title || ''}
                          // when rthe user write any letter take a copy from all old achivements  
                          onChange={e => {
                            const newAchievements = [...(form.achievements || [])];
                            // then find the index of acheve. we edit to edit his title only 
                            newAchievements[index] = { ...newAchievements[index], title: e.target.value };
                            // then save this edit in the form memory
                            setForm({ ...form, achievements: newAchievements });
                          }}
                        />
                        {/* for the date  */}
                        <input
                        // we made the type date to make the system show a calender so the user can choose specific date
                          type="date"
                          // link the date value with the same achivement
                          value={ach.date || ''}
                          // when user cjoose the date take a copy from the old achivements
                          onChange={e => {
                            const newAchievements = [...(form.achievements || [])];
                            // find achive index and change only the value of that achive.
                            newAchievements[index] = { ...newAchievements[index], date: e.target.value };
                            // save the edit to the form memory
                            setForm({ ...form, achievements: newAchievements });
                          }}
                        />
                        {/* the describtion */}
                        <textarea
                        // leave a 2 rows hight for writing
                          rows={2}
                          placeholder="Description"
                          value={ach.description || ''}
                          // take a copy from old achivement find the index and eedit only for the achivement then save in memory
                          onChange={e => {
                            const newAchievements = [...(form.achievements || [])];
                            newAchievements[index] = { ...newAchievements[index], description: e.target.value };
                            setForm({ ...form, achievements: newAchievements });
                          }}
                        />
                        {/* the remove button */}
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
                          requestConfirm(
                            'Remove Achievement',
                            'Are you sure you want to remove this achievement?',
                            () => {
                              // when the user click on it the system makes a filter on the achivements onad delete only that achive...
                              const newAchievements = form.achievements.filter((_, i) => i !== index);
                              // then save in the memory
                              setForm({ ...form, achievements: newAchievements });
                            }
                          );
                        }}>
                          <HiTrash /> Remove
                        </button>
                      </div>
                    ))}
                    {/* make add new achivement button */}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      // when user click on it, the system creade new form contains empty title, date, and descrip
                      onClick={() => setForm({ ...form, achievements: [...(form.achievements || []), { id: String(Date.now()), title: '', date: '', description: '' }] })}
                    >
                      + Add New Achievement
                    </button>
                  </div>
                  // if we are in not in the editing mode
                ) : (
                  <div className="achievements-content">
                    {/* check if there is any saved achivements  */}
                    {displayUser.achievements && displayUser.achievements.length > 0 ? (
                      // make a loop to draw all the achivements
                      displayUser.achievements.map((a, i) => (
                        // the container that has one achive..
                        <div key={a.id || i} className="achievement-item">
                          {/* we put in the header the title in bolf font and the date  */}
                          <div className="achievement-header-row">
                            <p><strong>{a.title}</strong></p>
                            {a.date && <span className="achievement-date-badge">{a.date}</span>}
                          </div>
                          {a.description && <p className="achievement-desc">{a.description}</p>}
                        </div>
                      ))
                      // if the system fnd the achive.. list empty print text 
                    ) : (
                      <p className="empty-text">No achievements added yet.</p>
                    )}
                  </div>
                )}
              </div>

            {/* Skills Card */}
              <div className="profile-card profile-card--skills">
                <h3><HiStar /> Skills</h3>
                {editing && isOwner ? (
                  <div className="skills-edit-section">
                    
                    {/* to make the search list */}
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', width: '100%' }}>
                      <div style={{ position: 'relative', width: '70%' }}>
                        <input 
                          placeholder="Search for a skill (e.g. React, Data Analysis)..." 
                          className="profile-bio-input" 
                          style={{ width: '100%' }}
                          value={skillSearch}
                          onChange={(e) => {
                            setSkillSearch(e.target.value);
                            setShowSkillDropdown(true);
                          }}
                          onFocus={() => setShowSkillDropdown(true)}
                        
                          onBlur={() => setTimeout(() => setShowSkillDropdown(false), 200)}
                        />
                        
                        {/* we made this drobdown list to appear when the user write in the search*/}
                        {showSkillDropdown && (
                          <ul className="skills-dropdown">
                            {Availableskills.filter(s => 
                              s.toLowerCase().includes(skillSearch.toLowerCase()) && 
                              // disappear the skills the user already chose
                              !(form.skills || []).includes(s) 
                            ).length > 0 ? (
                              Availableskills.filter(s => 
                                s.toLowerCase().includes(skillSearch.toLowerCase()) && 
                                !(form.skills || []).includes(s)
                              ).map(skill => (
                                <li key={skill} onClick={() => handleAddSelectedSkill(skill)}>
                                  + {skill}
                                </li>
                              ))
                            ) : (
                              <li className="no-skills-found">No matching skills found</li>
                            )}
                          </ul>
                        )}
                      </div>
                      
                    {/* to add a custom skill if the user not found the skill in the search */}
                      <button 
                        type="button" 
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          if (skillSearch.trim()) {
                            handleAddSelectedSkill(skillSearch.trim());
                          }
                        }}
                      >
                        Add Custom skill
                      </button>
                    </div>

                    <div className="skills-list">
                      {(form.skills || []).map((skill, index) => (
                       <span key={index} className="skill-badge edit-mode">
                          {skill} 
                          <span className="remove-skill" onClick={() => {
                            requestConfirm(
                              'Remove Skill',
                              `Are you sure you want to remove "${skill}" from your skills?`,
                              () => {
                                const newSkills = form.skills.filter((_, i) => i !== index);
                                setForm({ ...form, skills: newSkills });
                              }
                            );
                          }}>×</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="skills-list">
                    {(displayUser.skills || []).map((skill, index) => (
                      <span key={index} className="skill-badge">{skill}</span>
                    ))}
                    {(!displayUser.skills || displayUser.skills.length === 0) && <span style={{ color: '#9ca3af' }}>No skills added yet.</span>}
                  </div>
                )}
              </div>
            </>
          )}

          {/* we then made Personal Info card */}
          <div className="profile-card">
            <h3>{displayUser.role === 'company' ? 'Company Details' : 'Personal Information'}</h3>
            {/* make a grid to order info lines below each others */}
            {/* Validation error banner */}
            {editing && isOwner && formError && (
              <div style={{
                background: '#fef2f2',
                border: '1px solid #fca5a5',
                borderRadius: '8px',
                padding: '10px 16px',
                marginBottom: '16px',
                color: '#b91c1c',
                fontSize: '0.9rem',
                fontWeight: 500,
              }}>
                {formError}
              </div>
            )}
            <div className="info-grid">
              {/* Email - editable for alumni and company */}
              <InfoRow 
                icon={<HiEnvelope />} 
                label="Email" 
                value={editing && isOwner ? (
                  <input 
                    type="email" 
                    value={form.email || ''} 
                    onChange={e => setForm({...form, email: e.target.value})} 
                    placeholder="your.email@example.com"
                  />
                ) : displayUser.email} 
                editing={editing && isOwner}
              />
              
             
              {displayUser.role !== 'company' && (
                <>
                  {/* Faculty - editable dropdown */}
                  <InfoRow 
                    icon={<HiAcademicCap />} 
                    label="Faculty" 
                    value={editing && isOwner ? (
                      <select 
                        value={form.faculty || ''} 
                        onChange={e => setForm({...form, faculty: e.target.value, major: ''})}
                      >
                        <option value="">Select Faculty</option>
                        {faculties.map(f => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    ) : displayUser.faculty} 
                    editing={editing && isOwner}
                  />
                  {/* Graduation Year - editable dropdown */}
                  <InfoRow 
                    icon={<HiCalendar />} 
                    label="Graduation Year" 
                    value={editing && isOwner ? (
                      <select 
                        value={form.graduationYear || ''} 
                        onChange={e => setForm({...form, graduationYear: e.target.value})}
                      >
                        <option value="">Select Year</option>
                        {graduationYears.map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    ) : displayUser.graduationYear} 
                    editing={editing && isOwner}
                  />
                  {/* Major - editable dropdown (depends on faculty) */}
                  <InfoRow 
                    icon={<HiAcademicCap />} 
                    label="Major" 
                    value={editing && isOwner ? (
                      <select 
                        value={form.major || ''} 
                        onChange={e => setForm({...form, major: e.target.value})}
                        disabled={!form.faculty}
                      >
                        <option value="">{form.faculty ? 'Select Major' : 'Select Faculty first'}</option>
                        {(majorsByFaculty[form.faculty] || []).map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    ) : displayUser.major} 
                    editing={editing && isOwner}
                  />
                  
                  {/* GPA - editable number input */}
                  <InfoRow 
                    icon={<HiChartBar />} 
                    label="GPA" 
                    value={editing && isOwner ? (
                      <input 
                        type="number" 
                        step="0.01" 
                        min="0" 
                        max="4" 
                        value={form.gpa ?? ''} 
                        onChange={e => setForm({...form, gpa: e.target.value})}
                        placeholder="e.g. 3.8"
                      />
                    ) : displayUser.gpa} 
                    editing={editing && isOwner}
                  />

                  {/* the row of the comapny  */}
                  <InfoRow 
                    icon={<HiBriefcase />} 
                    label="Company" 
                    // user can edit it 
                    value={editing && isOwner ? (
                      <input value={form.company || ''} onChange={e => setForm({...form, company: e.target.value})} />
                    ) : displayUser.company} 
                    editing={editing && isOwner}
                  />
                  {/* the row of the role  */}
                  <InfoRow 
                    icon={<HiBriefcase />} 
                    label="Role" 
                    // user can rdit his role
                    value={editing && isOwner ? (
                      <input value={form.jobTitle || ''} onChange={e => setForm({...form, jobTitle: e.target.value})} />
                    ) : displayUser.jobTitle} 
                    editing={editing && isOwner}
                  />
                </>
              )}
              {/* company info */}
              {displayUser.role === 'company' && (
                <>
                  <InfoRow 
                    icon={<HiUser />} 
                    label="HR Representative" 
                    value={editing && isOwner ? <input value={form.name || ''} onChange={e => setForm({...form, name: e.target.value})} /> : displayUser.name} 
                    editing={editing && isOwner}
                  />
                  <InfoRow 
                    icon={<HiGlobeAlt />} 
                    label="Website" 
                    value={editing && isOwner ? <input value={form.website || ''} onChange={e => setForm({...form, website: e.target.value})} /> : (displayUser.website ? <a href={displayUser.website} target="_blank" rel="noreferrer" style={{color: '#0ea5e9'}}>{displayUser.website}</a> : '—')} 
                    editing={editing && isOwner}
                  />
                </>
              )}

              {/* row for phone num */}
              <InfoRow 
                icon={<HiPhone />} 
                label="Phone" 
                // can be edited by user
                value={editing && isOwner ? (
                  <input value={form.phone || ''} onChange={e => setForm({...form, phone: e.target.value})} />
                ) : displayUser.phone} 
                editing={editing && isOwner}
              />
              {/* row for location */}
              <InfoRow 
                icon={<HiMapPin />} 
                label="Location" 
                // location can be edited by user
                value={editing && isOwner ? (
                  <input value={form.location || ''} onChange={e => setForm({...form, location: e.target.value})} />
                ) : displayUser.location} 
                editing={editing && isOwner}
              />
            </div>
          </div>
        </div>

        {/* if Company show Jobs, if Alumni show Posts */}
        {displayUser.role === 'company' ? (
          <div className="profile-posts-section">
            <h2>{isOwner ? 'Our Published Jobs' : 'Published Jobs'} ({jobsCountLabel})</h2>
            {isLoadingJobs ? (
              <LoadingState message="Loading jobs…" />
            ) : myJobs.length === 0 ? (
              <div className="empty-posts">
                <p>No jobs published yet.</p>
              </div>
            ) : (
              <div className="my-posts-list">
                {myJobs.map(job => (
                  <div key={job.id} className="my-post-card" style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '16px', marginBottom: '16px' }}>
                    <div className="my-post-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <h3 style={{ margin: 0, color: '#1a1f36', fontSize: '1.15rem' }}>{job.title}</h3>
                      {isOwner && (
                        <button className="delete-btn" onClick={() => requestConfirm('Delete Job', 'Are you sure you want to delete this job?', () => deleteJob(job.id))}>
                          <HiTrash />
                        </button>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '12px', color: '#6b7280', fontSize: '0.85rem', marginBottom: '12px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><HiMapPin /> {job.location}</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><HiBriefcase /> {job.type}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.95rem', color: '#374151', lineHeight: '1.5' }}>{job.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : currentUser?.role === 'company' && !isOwner ? null : (
          <div className="profile-posts-section">
            {/* the title "my posts" and beside it the length (the number of user posts) */}
            <h2>My Posts ({postsCountLabel})</h2>
            {isLoadingPosts ? (
              <LoadingState message="Loading posts…" />
            ) : myPosts.length === 0 ? (
              <div className="empty-posts">
                <p>No posts yet.</p>
              </div>
              // if user has posts
            ) : (
              // make a container to ordering the user posts
              <div className="my-posts-list">
                {/* Map over displayedPosts (max 3 initially) instead of myPosts */}
                {displayedPosts.map(post => (
                  <div key={post.id} className="my-post-card">
                    <div className="my-post-header">
                      {/* print the post time using timeago fun we made */}
                      <span className="my-post-time">{timeAgo(post.timestamp)}</span>
                      {/* trash icon to remove any post (Protected by isOwner) */}
                      {isOwner && (
                        <button className="delete-btn" onClick={() => requestConfirm('Delete Post', 'Are you sure you want to delete this post?', () => deletePost(post.id))}><HiTrash /></button>
                      )}
                    </div>
                    {/* display post content */}
                    <p>{post.content}</p>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '15px' }}>
                      <span className="my-post-comments">{post.commentsCount ?? (post.comments?.length ?? 0)} comment{(post.commentsCount ?? post.comments?.length ?? 0) !== 1 ? 's' : ''}</span>
                      <Link 
                        to={`/feed?postId=${post.id}`} 
                        className="btn btn-sm btn-secondary" 
                        style={{ textDecoration: 'none', padding: '4px 12px', fontSize: '0.8rem', background: '#e0e7ff', color: '#4f46e5', fontWeight: 'bold' }}
                      >
                        View in Feed ↗
                      </Link>
                    </div>
                  </div>
                ))}
  
                {myPosts.length > 3 && (
                  <button 
                    className="toggle-posts-btn"
                    onClick={() => setShowAllPosts(!showAllPosts)}
                  >
                    {showAllPosts ? 'Show Less' : `View All ${myPosts.length} Posts`}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

          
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

// make the fun of Info row that help in bringing the icon and label and value and editing
function InfoRow({ icon, label, value, editing }) {
  return (
    <div className="info-row">
      <span className="info-icon">{icon}</span>
      <span className="info-label">{label}</span>
      {/* if we are in editing mode  */}
      {editing && typeof value === 'object' ? (
        // draw the input box and send it beside the row 
        <div className="info-value-edit">{value}</div>
        // if we are not editing mode draw the main text and if text not found draw -
      ) : (
        <span className="info-value">{value || '—'}</span>
      )}
    </div>
  );
}