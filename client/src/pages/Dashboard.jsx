// import use Auth to know who is the user (alumni/admin) and  the dashboard will display based on that
import { useAuth } from '../context/AuthContext';
// import usedata to get easily the funs of the content elememts so we can use it here
import { useData } from '../context/DataContext';
import LoadingState from '../components/Feedback/LoadingState';
// import link so the user can easily go to any page from this page
import { Link } from 'react-router-dom';
// import all icons used in this page
import {
  HiUsers,
  HiBriefcase,
  HiCalendarDays,
  HiMegaphone,
  HiClipboardDocumentList,
  HiNewspaper,
  HiArrowTrendingUp,
} from 'react-icons/hi2';
// import the design of the dashboard
import './Dashboard.css';

// make the main fun of the dashboard 
export default function Dashboard() {
  // open the useAuth so we can grab user info and use it in the page for example to welcoming him by his name
  const { user } = useAuth();
  // open the useData and grap from it the all funs to easily make analysis from them 
  const { posts, jobs, events, announcements, surveys, loading } = useData();

  // we made a list to prepare creating the squares of each page to we can display statistics
  const stats = [
    // we see how many of the item(posts) and put a relted icon with different color and the link to go to the related page
    { label: 'Upcoming Events', value: loading?.events ? '—' : events.filter(e => new Date(e.date) >= new Date()).length, icon: <HiCalendarDays />, color: '#f59e0b', link: '/events' },
    { label: 'Active Surveys', value: loading?.surveys ? '—' : surveys.filter(s => s.status === 'active').length, icon: <HiClipboardDocumentList />, color: '#8b5cf6', link: '/surveys' },
  ];

      // we made these vars  to display recents 3 announcements and 3 upcoming events
  const recentAnnouncements = announcements.slice(0, 3);
  const upcomingEvents = events
    .filter(e => new Date(e.date) >= new Date())
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 3);

  // start drawing the dashboard
  return (
    <div className="dashboard">
      {/* make the header of the dashboard */}
      <div className="dashboard-header">
        <div>
          {/* welcomeing  the user  with his first name */}
          <h1>Welcome back, {user?.name?.split(' ')[0]}! </h1>
          <p>Here&apos;s what&apos;s happening in your alumni network</p>
        </div>
      </div>
    {/* we made stats grid to ordering the cards of statistics beside each other */}
      <div className="stats-grid">
        {/* make a loop on the list we made */}
        {stats.map(stat => (
          // we made each card as link so if the user click on it it redirect him to the page
          // we used style here to send these cards to the css file so we can color them 
          <Link to={stat.link} key={stat.label} className="stat-card" style={{ '--accent': stat.color }}>
            {/* then drawing the icons that appear in each card */}
            <div className="stat-icon">{stat.icon}</div>
            {/* container so we can write the label of the page and the number of the statistics on  */}
            <div className="stat-info">
              <span className="stat-value">{stat.value}</span>
              <span className="stat-label">{stat.label}</span>
            </div>
          </Link>
        ))}
      </div>

        {/* we made a grid so we can split the screen to two big sections on for the recent announcement and one for the upcoming events */}
      <div className="dashboard-grid">
        {/* create the recent announcements section */}
        <div className="dashboard-section">
          <div className="section-header">
            {/* we made a link "see all" so if the user click on it he goes to the announcement page */}
            <h2><HiMegaphone /> Recent Announcements</h2>
            <Link to="/announcements" className="see-all">See All</Link>
          </div>
          {/* make a list to loop over the announcement and display the recents 3 */}
          <div className="section-list">
            {loading?.announcements ? (
              <LoadingState message="Loading announcements…" />
            ) : recentAnnouncements.length === 0 ? (
              <div className="list-item">
                <div className="list-item-content">
                  <p>No announcements yet.</p>
                </div>
              </div>
            ) : recentAnnouncements.map(a => (
              // make a container for each announcement
              <div key={a.id} className="list-item">
                <div className="list-item-content">
                  {/* display the announcement title */}
                  <h4>{a.title}</h4>
                  {/* display the annpuncement content and take only first 120 letters to not take much area */}
                  <p>{a.content.substring(0, 120)}...</p>
                  {/* display the announcement date */}
                  <span className="list-item-date">{a.date}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        
        {/* start the upcoming events  section  */}
        <div className="dashboard-section">
          <div className="section-header">
            <h2><HiCalendarDays /> Upcoming Events</h2>
             {/* we made a link "see all" so if the user click on it he goes to the events page */}
            <Link to="/events" className="see-all">See All</Link>
          </div>
          <div className="section-list">
            {/* make a loop on the events and display only upcoming 3 events */}
            {loading?.events ? (
              <LoadingState message="Loading events…" />
            ) : upcomingEvents.length === 0 ? (
              <div className="list-item">
                <div className="list-item-content">
                  <p>No upcoming events.</p>
                </div>
              </div>
            ) : upcomingEvents.map(e => (
              // we made a column container 
              <div key={e.id} className="list-item">
                {/* we made a square to display on it the date of the event */}
                <div className="event-date-badge">
                  {/* we get the name of the month and the day only to display on this square */}
                  <span className="event-month">{new Date(e.date).toLocaleString('default', { month: 'short' })}</span>
                  <span className="event-day">{new Date(e.date).getDate()}</span>
                </div>
                {/*  display the describtion of the event */}
                <div className="list-item-content">
                  <h4>{e.title}</h4>
                  <p>{e.location}</p>
                  {/* to display number of people registered in the event and the total capacity */}
                  <span className="list-item-meta">{e.registered}/{e.capacity} registered</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

    {/* we made quick buttons to go to pages */}
    {/* for each button we put its title and the icon and the link that redirect the user to this page */}
      <div className="dashboard-section quick-links-section">
        <h2>Quick Actions</h2>
        <div className="quick-links">
          <Link to="/feed" className="quick-link">
            <HiNewspaper />
            <span>Browse Feed</span>
          </Link>
          <Link to="/jobs" className="quick-link">
            <HiBriefcase />
            <span>Find Jobs</span>
          </Link>
          <Link to="/events" className="quick-link">
            <HiCalendarDays />
            <span>View Events</span>
          </Link>
          <Link to="/profile" className="quick-link">
            <HiUsers />
            <span>My Profile</span>
          </Link>
          <Link to="/surveys" className="quick-link">
            <HiClipboardDocumentList />
            <span>Take Survey</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
