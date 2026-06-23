import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { HiAcademicCap, HiEnvelope, HiLockClosed, HiUser, HiPhone, HiBuildingOffice, HiChartBar, HiEye, HiEyeSlash, HiGlobeAlt, HiMapPin } from 'react-icons/hi2';
import './Auth.css';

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

const countDigits = (value) => {
  if (typeof value !== 'string') return 0;
  return value.replace(/\D/g, '').length;
};

// mak ethe registration fun 
export default function Register() {
  //  we made a memory to know which form we are displaying (false = Alumni Form, true = Company Form)
  const [isCompanyMode, setIsCompanyMode] = useState(false);

  // we made one big memory to save what user write in all sections rather than making many memories for each
  const [formData, setFormData] = useState({
    // Shared fields
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    // Alumni specific fields
    faculty: '',
    graduationYear: '',
    major: '',
    gpa: '', 
    // Company specific fields
    companyName: '',
    website: '',
    location: '',
  });
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const { register } = useAuth();
  const notify = useNotifications();
  const navigate = useNavigate();
  // we made handle change to handle any changes the use make in this page (writing in the form bars)
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      if (name === 'faculty') {
        return { ...prev, faculty: value, major: '' };
      }
      return { ...prev, [name]: value };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isCompanyMode) {
      if (!formData.name || !formData.email || !formData.password || !formData.faculty || !formData.graduationYear || !formData.gpa || !formData.major || !formData.phone) {
        setError('Please fill in all required fields');
        return;
      }
    } else {
      if (!formData.companyName || !formData.email || !formData.password || !formData.location || !formData.phone) {
        setError('Please fill in all required company fields');
        return;
      }
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    const phoneDigits = countDigits(formData.phone);
    if (phoneDigits > 12) {
      setError('Phone number must be at most 12 digits (excluding +).');
      return;
    }

    const finalData = { ...formData, role: isCompanyMode ? 'company' : 'alumni' };

    setLoading(true);
    try {
      const result = await register(finalData);
      if (result.pendingApproval) {
        notify.success('Registration successful! Please wait for Admin approval before logging in.', { title: 'Submitted', durationMs: 6000 });
        navigate('/login');
      } else {
        notify.success('Account created successfully.');
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  // we made this fun to help grabing the current yesr from the pc
  const currentYear = new Date().getFullYear();

  // once the uni first graduation year is 2025 we make if condition if the current year is bigger than 2025 the
  //  drobdown list will show the years starting from the newest year going down to 2025 
  const maxYear = currentYear > 2025 ? currentYear : 2025;
  const years = Array.from({ length: maxYear - 2024 }, (_, i) => maxYear - i);

  // starting drawing the page we grab the container and the gradient colored background an do on
  return (
    <div className="auth-page">
      <div className="auth-container">
        {/* start bulding the left container of the page */}
        <div className="auth-left">
          <div className="auth-brand">
            <h1>EUI Alumni System</h1>
            <p>Join the EUI network to connect, hire, and grow together.</p>
          </div>
          {/* make the 3 statments appering and the 3 dots */}
          <div className="auth-features">
            <div className="feature">
              <span className="feature-dot"></span>
              <span>{isCompanyMode ? "Access top talent from EUI" : "Build your professional profile"}</span>
            </div>
            <div className="feature">
              <span className="feature-dot"></span>
              <span>{isCompanyMode ? "Post jobs and internships" : "Network with alumni from all faculties"}</span>
            </div>
            <div className="feature">
              <span className="feature-dot"></span>
              <span>{isCompanyMode ? "View detailed alumni portfolios" : "Access exclusive job postings and events"}</span>
            </div>
          </div>
        </div>

    {/* start building the right container */}
        <div className="auth-right">
          {/* create the container */}
          <div className="auth-form-container">
            <h2>{isCompanyMode ? "Register Company" : "Create Account"}</h2>
            <p className="auth-subtitle">{isCompanyMode ? "Create an employer account" : "Register as an EUI alumni"}</p>

            {/* if the system found any error (incorrect format, password length....) it will
             be displayed on the screen to user  */}
            {error && <div className="auth-error">{error}</div>}
            
            {/* make the form and when the user click on submit button it send the data to the fun handle submit */}
            <form onSubmit={handleSubmit} className="auth-form">
              
              {/* alumni form fields */}
              {!isCompanyMode && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="name">Full Name *</label>
                      <div className="input-wrapper">
                        <input id="name" name="name" type="text" placeholder="Your full name" value={formData.name} onChange={handleChange} />
                        <HiUser className="input-icon" />
                      </div>
                    </div>
                    <div className="form-group">
                      <label htmlFor="reg-email">Email Address *</label>
                      <div className="input-wrapper">
                        <input id="reg-email" name="email" type="email" placeholder="your.name@gmail.com" value={formData.email} onChange={handleChange} />
                        <HiEnvelope className="input-icon" />
                      </div>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="faculty">Faculty *</label>
                      <div className="input-wrapper">
                        <select id="faculty" name="faculty" value={formData.faculty} onChange={handleChange} style={{ paddingLeft: formData.faculty ? '16px' : '38px' }}>
                          <option value="">{"\u00A0\u00A0\u00A0\u00A0\u00A0"}Select Faculty</option>
                          {faculties.map(f => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                        <HiBuildingOffice className="input-icon" style={formData.faculty ? { opacity: 0, transform: 'scale(0.7) translateX(-4px)' } : { left: '14px' }} />
                      </div>
                    </div>
                    <div className="form-group">
                      <label htmlFor="graduationYear">Graduation Year *</label>
                      <div className="input-wrapper">
                        <select id="graduationYear" name="graduationYear" value={formData.graduationYear} onChange={handleChange} style={{ paddingLeft: formData.graduationYear ? '16px' : '38px' }}>
                          <option value="">{"\u00A0\u00A0\u00A0\u00A0\u00A0"}Select Year</option>
                          {years.map(y => (
                            <option key={y} value={y}>{y}</option>
                          ))}
                        </select>
                        <HiAcademicCap className="input-icon" style={formData.graduationYear ? { opacity: 0, transform: 'scale(0.7) translateX(-4px)' } : { left: '14px' }} />
                      </div>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="major">Major *</label>
                      <div className="input-wrapper">
                        <select
                          id="major"
                          name="major"
                          value={formData.major}
                          onChange={handleChange}
                          disabled={!formData.faculty}
                          style={{ paddingLeft: formData.major ? '16px' : '38px' }}
                        >
                          <option value="">{"\u00A0\u00A0\u00A0\u00A0\u00A0"}{formData.faculty ? 'Select Major' : 'Select Faculty first'}</option>
                          {(majorsByFaculty[formData.faculty] || []).map(m => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                        <HiAcademicCap className="input-icon" style={formData.major ? { opacity: 0, transform: 'scale(0.7) translateX(-4px)' } : { left: '14px' }} />
                      </div>
                    </div>
                    <div className="form-group">
                      <label htmlFor="gpa">GPA *</label>
                      <div className="input-wrapper">
                        <input id="gpa" name="gpa" type="number" step="0.01" min="0" max="4" placeholder="e.g. 3.8" value={formData.gpa} onChange={handleChange} />
                        <HiChartBar className="input-icon" />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* company form fields */}
              {isCompanyMode && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="companyName">Company Name *</label>
                      <div className="input-wrapper">
                        <input id="companyName" name="companyName" type="text" placeholder="e.g. Microsoft Egypt" value={formData.companyName} onChange={handleChange} />
                        <HiBuildingOffice className="input-icon" />
                      </div>
                    </div>
                    <div className="form-group">
                      <label htmlFor="reg-email">Company Email *</label>
                      <div className="input-wrapper">
                        <input id="reg-email" name="email" type="email" placeholder="hr@company.com" value={formData.email} onChange={handleChange} />
                        <HiEnvelope className="input-icon" />
                      </div>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="location">Location *</label>
                      <div className="input-wrapper">
                        <input id="location" name="location" type="text" placeholder="e.g. Cairo, Egypt" value={formData.location} onChange={handleChange} />
                        <HiMapPin className="input-icon" />
                      </div>
                    </div>
                    <div className="form-group">
                      <label htmlFor="website">Website / Social Media</label>
                      <div className="input-wrapper">
                        <input id="website" name="website" type="text" placeholder="https://..." value={formData.website} onChange={handleChange} />
                        <HiGlobeAlt className="input-icon" />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* common fields between the company and the alumni (phone and password) */}
              <div className="form-group">
                <label htmlFor="phone">Contact Phone Number *</label>
                <div className="input-wrapper">
                  <input id="phone" name="phone" type="tel" placeholder="+20 xxx xxx xxxx" value={formData.phone} onChange={handleChange} />
                  <HiPhone className="input-icon" />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="reg-password">Password *</label>
                  <div className="input-wrapper">
                    <input id="reg-password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Min 6 characters" value={formData.password} onChange={handleChange} style={{ paddingRight: '40px' }} />
                    <HiLockClosed className="input-icon" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '14px', background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af', padding: '0', display: 'flex' }}>
                      {showPassword ? <HiEyeSlash size={18} /> : <HiEye size={18} />}
                    </button>
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="confirmPassword">Confirm Password *</label>
                  <div className="input-wrapper">
                    <input id="confirmPassword" name="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} placeholder="Confirm password" value={formData.confirmPassword} onChange={handleChange} style={{ paddingRight: '40px' }} />
                    <HiLockClosed className="input-icon" />
                     <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={{ position: 'absolute', right: '14px', background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af', padding: '0', display: 'flex' }}>
                      {showConfirmPassword ? <HiEyeSlash size={18} /> : <HiEye size={18} />}
                    </button>
                  </div>
                </div>
              </div>
              
              <button type="submit" className="auth-btn" disabled={loading}>
                {loading ? 'Please wait...' : (isCompanyMode ? 'Submit for Approval' : 'Create Account')}
              </button>
            </form>
            
            {/* The link to toggle between alumni and company registration */}
            <div style={{ textAlign: 'center', marginTop: '20px', borderTop: '1px solid #e5e7eb', paddingTop: '15px' }}>
              {!isCompanyMode ? (
                <p className="auth-footer-text" style={{ marginTop: '0' }}>
                  Are you a company hiring? <button onClick={() => setIsCompanyMode(true)} style={{ background: 'none', border: 'none', color: '#0759ac', fontWeight: 'bold', cursor: 'pointer', padding: 0 }}>Register here</button>
                </p>
              ) : (
                <p className="auth-footer-text" style={{ marginTop: '0' }}>
                  Are you an EUI alumni? <button onClick={() => setIsCompanyMode(false)} style={{ background: 'none', border: 'none', color: '#0759ac', fontWeight: 'bold', cursor: 'pointer', padding: 0 }}>Register here</button>
                </p>
              )}
              
              {/* the footer is if the user already have account so he could sign in */}
              <p className="auth-footer-text" style={{ marginTop: '10px' }}>
                Already have an account? <Link to="/login">Sign In</Link>
              </p>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}