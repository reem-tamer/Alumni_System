import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { HiMegaphone, HiTrash } from 'react-icons/hi2';
import LoadingState from '../components/Feedback/LoadingState';
// we use this tool from date-fns library to make date format readable and organized
import { format } from 'date-fns';
import './Announcements.css';

export default function Announcements() {
  // to know who is the current user
  const { user } = useAuth();
  // from use data gran announcements fun and the delete
  const { announcements, deleteAnnouncement, loading } = useData();
  const [selectedAnnouncementId, setSelectedAnnouncementId] = useState(null);

  const isLoading = loading?.announcements;

  // we make a list to sort announcement by date, the newest one will appear first
  const sorted = [...announcements].sort((a, b) => new Date(b.date) - new Date(a.date));
  const selectedAnnouncement = announcements.find(ann => ann.id === selectedAnnouncementId) || null;

  const openAnnouncement = (announcementId) => setSelectedAnnouncementId(announcementId);
  const closeAnnouncement = () => setSelectedAnnouncementId(null);

  useEffect(() => {
    if (selectedAnnouncement) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [selectedAnnouncement]);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        closeAnnouncement();
      }
    };

    if (selectedAnnouncement) {
      window.addEventListener('keydown', handleEscape);
    }

    return () => window.removeEventListener('keydown', handleEscape);
  }, [selectedAnnouncement]);

// to make the page header and content
  return (
    <div className="announcements-page">
      <div className="page-header">
        <div>
          <h1>Announcements</h1>
          <p>Important updates from the alumni office and community</p>
        </div>
      </div>
      {/* we bac a container to put the announcement list in it then map on the
       list of sorted announcement and draw a card for each announcement*/}
      <div className="announcements-list">
        {isLoading ? (
          <LoadingState message="Loading announcements…" />
        ) : (
          <>
            {sorted.map(ann => (
              <div
                key={ann.id}
                className="announcement-card"
                role="button"
                tabIndex={0}
                onClick={() => openAnnouncement(ann.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openAnnouncement(ann.id);
                  }
                }}
              >
                {/* and inshide the card we put the content and the header and the Date after formatting it */}
                <div className="announcement-content">
                  <div className="announcement-header">
                    {/* we made announcement meta to put the side info like the date and the author who write the announcement */}
                    <div className="announcement-meta">
                      <span className="announcement-date">{format(new Date(ann.date), 'MMM d, yyyy')}</span>
                    </div>
                    {/* we made this condition to see if the user is the admin the delete button will 
                    appear else it will not appear to the alumni */}
                    {user?.role === 'admin' && (
                      <button className="delete-btn" onClick={(e) => {
                        e.stopPropagation();
                        deleteAnnouncement(ann.id);
                      }}><HiTrash /></button>
                    )}
                  </div>
                  {/* print the title of the announcement then the content then the footer (we will write in it who created this announcemet) */}
                  <h3>{ann.title}</h3>
                  <p>{summarizeText(ann.content)}</p>
                  <div className="announcement-footer">
                    <span className="announcement-author">Posted by {ann.author}</span>
                    <button type="button" className="announcement-details-toggle" onClick={(e) => {
                      e.stopPropagation();
                      openAnnouncement(ann.id);
                    }}>
                      View details
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {/* if the announcemet page is empty a statement appers in the page "NO announcement yet"  */}
            {announcements.length === 0 && (
              <div className="empty-state">
                <HiMegaphone className="empty-icon" />
                <p>No Announcements Yet</p>
              </div>
            )}
          </>
        )}
      </div>

      {selectedAnnouncement && createPortal(
        <div className="announcement-modal-overlay" onClick={closeAnnouncement}>
          <div className="announcement-modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby={`announcement-modal-title-${selectedAnnouncement.id}`}>
            <button type="button" className="announcement-modal-close" onClick={closeAnnouncement} aria-label="Close announcement details">
              &times;
            </button>
            <AnnouncementDetailsCard
              announcement={selectedAnnouncement}
              user={user}
              onDelete={deleteAnnouncement}
              onClose={closeAnnouncement}
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

function summarizeText(text, maxLength = 160) {
  const value = (text || '').trim();
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength).trimEnd()}…`;
}

function AnnouncementDetailsCard({ announcement, user, onDelete, onClose }) {
  return (
    <div className="announcement-modal-content">
      <div className="announcement-modal-header">
        <div>
          <div className="announcement-modal-eyebrow">Announcement</div>
          <h3 id={`announcement-modal-title-${announcement.id}`}>{announcement.title}</h3>
        </div>
        <div className="announcement-modal-date">{format(new Date(announcement.date), 'MMM d, yyyy')}</div>
      </div>

      <p className="announcement-modal-body">{announcement.content}</p>

      <div className="announcement-modal-footer">
        <span className="announcement-author">Posted by {announcement.author}</span>
        <div className="announcement-modal-actions">
          {user?.role === 'admin' && (
            <button className="delete-btn" onClick={() => onDelete(announcement.id)}><HiTrash /> Delete</button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
