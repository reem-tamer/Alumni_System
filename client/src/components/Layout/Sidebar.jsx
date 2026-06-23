// Navlink identify which page we are in now and make it with different color
// useNavigate allows navigate from page to page
import { NavLink, useNavigate } from 'react-router-dom';
// useAuth to identify the user info who is signing in now  
import { useAuth } from '../../context/AuthContext';
// we use HiHome Hi..... icons for design
import {
  HiHome,
  HiNewspaper,
  HiMegaphone,
  HiBriefcase,
  HiCalendarDays,
  HiClipboardDocumentList,
  HiUserCircle,
  HiArrowRightOnRectangle,
  HiUsers,
  HiChartBar,
  HiCog6Tooth,
  HiUserGroup, 
} from 'react-icons/hi2';
// import the sidebar design
import './Sidebar.css';

// create the sidebar
export default function Sidebar() {
  // export user info and logout function 
  const { user, logout } = useAuth();
  const navigate = useNavigate();

// when user click on logout, this function delete his info and return him back to the login page
  const handleLogout = () => {
    logout();
    navigate('/');
  };

  // we made 3 lists : one for alumni and one for admin  and one for companybecause their pages are different
  const alumniLinks = [
    // to is the final route,  label is the name appers in the sidebar
    { to: '/dashboard', icon: <HiHome />, label: 'Home' },
    { to: '/feed', icon: <HiNewspaper />, label: 'Alumni Feed' },
    { to: '/announcements', icon: <HiMegaphone />, label: 'Announcements' },
    { to: '/jobs', icon: <HiBriefcase />, label: 'Job Postings' },
    { to: '/events', icon: <HiCalendarDays />, label: 'Events' },
    { to: '/surveys', icon: <HiClipboardDocumentList />, label: 'Surveys' },
    { to: '/network', icon: <HiUserGroup />, label: 'Alumni Network' }, 
    { to: '/profile', icon: <HiUserCircle />, label: 'My Profile' },
  ];

  const adminLinks = [
    { to: '/admin', icon: <HiChartBar />, label: 'Dashboard' },
    { to: '/feed', icon: <HiNewspaper />, label: 'Alumni Feed' },
    { to: '/admin/users', icon: <HiUsers />, label: 'Manage Users' },
    { to: '/admin/events', icon: <HiCalendarDays />, label: 'Manage Events' },
    { to: '/admin/announcements', icon: <HiMegaphone />, label: 'Announcements' },
    { to: '/admin/surveys', icon: <HiClipboardDocumentList />, label: 'Surveys' },
    { to: '/admin/jobs', icon: <HiBriefcase />, label: 'Job Postings' },
    // { to: '/admin/settings', icon: <HiCog6Tooth />, label: 'Settings' },
  ];

  const companyLinks = [
    { to: '/company/directory', icon: <HiUserGroup />, label: 'Talent Directory' },
    { to: '/company/jobs', icon: <HiBriefcase />, label: 'Manage Our Jobs' },
    { to: '/profile', icon: <HiUserCircle />, label: 'Company Profile' },
  ];

  // if condition to check the role of the user and based on it the accosiated list appears
  let links = alumniLinks; // Default fallback is alumni
  if (user?.role === 'admin') {
    links = adminLinks; // Assign admin links if role is admin
  } else if (user?.role === 'company') {
    links = companyLinks; // Assign company links if role is company
  }

  return (
    // aside is allocated for the logo part (header - logo image - text.....)
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <span className="logo-icon">🎓</span>
          <span className="logo-text">EUI Alumni</span>
        </div>
      </div>
        {/* here is for the user picture */}
      <div className="sidebar-user">
        <div className="user-avatar">
          {/* charAt(0) takes the first letter of the user name and put it inside the picture ,
          if the name is not found it puts U instead */}
          <div className="sidebar-avatar">
            {user?.profileImage ? (
              <img 
                src={user.profileImage} 
                alt="Avatar" 
                style={{ width: '48px', height: '48px', minWidth: '48px', objectFit: 'cover', borderRadius: '50%', flexShrink: 0 }} 
              />
            ) : (
              // Print the first letter of the company name if company, else user name
              user?.role === 'company' ? user?.companyName?.charAt(0) : user?.name?.charAt(0)
            )}
          </div>

        </div>
        <div className="user-info">
          {/* user- name prints the user name on the screen */}
          <span className="user-name">
            {/* Display the company name  */}
            {user?.role === 'company' ? user?.companyName : (user?.name || 'User')}
          </span>
          {/* user- role prints admin, company hr, or alumni based on the user */}
          <span className="user-role">
            {user?.role === 'admin' ? 'Administrator' : user?.role === 'company' ? 'Company HR' : 'Alumni'}
          </span>
        </div>
      </div>

            {/* we use map to not write the code many times for each button for all pages
            so it go through alumni and admin button lists and print on screen the navlink automatically */}
      <nav className="sidebar-nav">
        {links.map(link => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            end={link.to === '/dashboard' || link.to === '/admin' || link.to === '/company/directory' || link.to === '/profile'}
          >
            {/* print on screen each button whth its label and icon */}
            <span className="nav-icon">{link.icon}</span>
            <span className="nav-label">{link.label}</span>
          </NavLink>
        ))}
      </nav>
        {/* in the footer put the logout button */}
      <div className="sidebar-footer">
        {/* on click we call the fun of the handle logout that remove the 
        user info and make him go back to the login page */}
        <button className="logout-btn" onClick={handleLogout}>
          <HiArrowRightOnRectangle />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}