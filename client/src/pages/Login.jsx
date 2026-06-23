import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { HiEnvelope, HiLockClosed, HiEye, HiEyeSlash } from 'react-icons/hi2';
import './Auth.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const result = await login(email, password);
      if (result.role === 'admin') {
        navigate('/admin');
      } else if (result.role === 'company') {
        navigate('/company/jobs');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  // draw the screen that will appear on the page 
  return (
    <div className="auth-page">
      <div className="auth-container">
        {/* start drawing the left container */}
        <div className="auth-left">
          <div className="auth-brand">
            {/* display the statments appers on the lets container */}
            <h1>EUI Alumni System</h1>
            <p>Stay connected with your alma mater and fellow graduates from the Egyptian University of Informatics.</p>
          </div>
          <div className="auth-features">
            <div className="feature">
              <span className="feature-dot"></span>
              <span>Connect with alumni across all four faculties</span>
            </div>
            <div className="feature">
              <span className="feature-dot"></span>
              <span>Discover job opportunities and career events</span>
            </div>
            <div className="feature">
              <span className="feature-dot"></span>
              <span>Stay updated with university announcements</span>
            </div>
          </div>
        </div>

      {/* start drwaing the righgt container */}
        <div className="auth-right">
          <div className="auth-form-container">
            <h2>Welcome Back</h2>
            <p className="auth-subtitle">Sign in to your account</p>

            {/* if the error memory has any error display it on the screen */}
            {error && <div className="auth-error">{error}</div>}

            {/* when the user sumbit (send his data by click sign in) use the fun of handle submit */}
            <form onSubmit={handleSubmit} className="auth-form">
              <div className="form-group">
                {/* write a text inside the email form to explain to user what shoould be written inside it */}
                <label htmlFor="email">Email Address</label>
                <div className="input-wrapper">
                  <input
                  // the pk that identify the email is the email  and make its type email to enfore user to use format of @.com
                    id="email"
                    type="email"
                    // an example to help user know what format to write 
                    placeholder="your.name@gmail.com"
                    // link the content written in this form to the email memory
                    value={email}
                    //  every time user click on a letter  we save this letter in t he memory
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <HiEnvelope className="input-icon" />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="password">Password</label>
                <div className="input-wrapper">
                  <input
                  // the pk of the password is the password and we made the type to password so 
                  // what is typed will be converted to secret black dots 
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <HiLockClosed className="input-icon" />
                  
                  <button 
                    type="button" 
                    className="password-toggle-btn" 
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex="-1"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <HiEyeSlash /> : <HiEye />}
                  </button>
                </div>
              </div>

              <button type="submit" className="auth-btn" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="auth-footer-text">
              Don&apos;t have an account? <Link to="/register">Sign Up</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}