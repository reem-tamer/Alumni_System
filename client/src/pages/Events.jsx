import { useState,useEffect } from 'react';
import { createPortal } from 'react-dom';
// useAuth to know who is the user 
import { useAuth } from '../context/AuthContext';
// useData to bring the page content and funs
import { useData } from '../context/DataContext';
import LoadingState from '../components/Feedback/LoadingState';
import { HiCalendar, HiMapPin, HiClock, HiUsers, HiTrash, HiCheck } from 'react-icons/hi2';
// we used format tool to convert date to simple readable date
import { format } from 'date-fns';
import './Events.css';

export default function Events() {
  // import current user info 
  const { user } = useAuth();
  // bring all needed fun 
  const { events, registerForEvent, unregisterFromEvent, deleteEvent, registeredEvents, loading } = useData();
  const isLoading = loading?.events;
  const [selectedEventId, setSelectedEventId] = useState(null);
  // we made this fun to know whether user is regisrting in the event or not 
  const isRegistered = (eventId) => registeredEvents.includes(eventId);

  // we made filter on the events to get upcoming events and sort it by its date 
  const upcoming = events.filter(e => new Date(e.date) >= new Date()).sort((a, b) => new Date(a.date) - new Date(b.date));
  // we made filter on events to get past events and sort it 
  const past = events.filter(e => new Date(e.date) < new Date()).sort((a, b) => new Date(b.date) - new Date(a.date));

  // nake the confirmation popup screen
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null });
  useEffect(() => {
    if (confirmDialog.isOpen) {
      document.body.style.overflow = 'hidden'; 
    } else {
      document.body.style.overflow = 'unset'; 
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [confirmDialog.isOpen]);

  const requestConfirm = (title, message, action) => setConfirmDialog({ isOpen: true, title, message, onConfirm: action });
  const closeConfirm = () => setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null });

  const selectedEvent = events.find(event => event.id === selectedEventId) || null;

  // fun to handle the unregistering 
  const handleUnregister = (eventId) => {
    requestConfirm('Cancel Registration', 'Are you sure you want to unregister from this event?', () => unregisterFromEvent(eventId));
  };

  const openEventDetails = (eventId) => {
    setSelectedEventId(eventId);
  };

  const closeEventDetails = () => {
    setSelectedEventId(null);
  };

  useEffect(() => {
    if (selectedEvent) {
      document.body.style.overflow = 'hidden';
    } else if (!confirmDialog.isOpen) {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [selectedEvent, confirmDialog.isOpen]);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        closeEventDetails();
      }
    };

    if (selectedEvent) {
      window.addEventListener('keydown', handleEscape);
    }

    return () => window.removeEventListener('keydown', handleEscape);
  }, [selectedEvent]);

  // start drawing events page
  return (
    <div className="events-page">
      <div className="page-header">
        <div>
          <h1>Events</h1>
          <p>Stay connected through alumni events and meetups</p>
        </div>
      </div>

      {isLoading ? (
        <LoadingState message="Loading events…" />
      ) : (
        <>
          {/* check of there is upcoming events */}
          {upcoming.length > 0 && (
            <>
              {/* if there is upcoming events loop over the events and display it  */}
              <h2 className="section-title">Upcoming Events</h2>
              {/* we made a grif to order the events cards */}
              <div className="events-grid">
                {upcoming.map(event => (
                  // we made a card to gather all event info 
                  <EventCard
                    key={event.id}
                    event={event}
                    onOpenDetails={openEventDetails}
                  />
                ))}
              </div>
            </>
          )}
          {/* check if there is a past events */}
          {past.length > 0 && (
            <>
              <h2 className="section-title past-title">Past Events</h2>
              <div className="events-grid past-grid">
                {/* loop over the past events and display each in a card */}
                {/* is registered here is false because user can not register beacuse this event is already ended */}
                {past.map(event => (
                  <EventCard
                    key={event.id}
                    event={event}
                    isPast
                    onOpenDetails={openEventDetails}
                  />
                ))}
              </div>
            </>
          )}
          {/* if ther is no event in the list display text "no events yet" */}
          {events.length === 0 && (
            <div className="empty-state">
              <HiCalendar className="empty-icon" />
              <p>No events yet</p>
            </div>
          )}
        </>
      )}

      {selectedEvent && createPortal(
        <div className="event-modal-overlay" onClick={closeEventDetails}>
          <div className="event-modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby={`event-modal-title-${selectedEvent.id}`}>
            <button type="button" className="event-modal-close" onClick={closeEventDetails} aria-label="Close event details">
              &times;
            </button>
            <EventDetailsCard
              event={selectedEvent}
              user={user}
              isPast={past.some(event => event.id === selectedEvent.id)}
              isRegistered={isRegistered(selectedEvent.id)}
              onRegister={registerForEvent}
              onUnregister={handleUnregister}
              onDelete={deleteEvent}
              onClose={closeEventDetails}
            />
          </div>
        </div>,
        document.body
      )}

      {/* confirmattion message */}
      {confirmDialog.isOpen && createPortal (
        <div className="confirm-overlay">
          <div className="confirm-box">
            <h3>{confirmDialog.title}</h3>
            <p>{confirmDialog.message}</p>
            <div className="confirm-actions">
              <button className="btn btn-secondary" onClick={closeConfirm}>Keep it</button>
              <button className="btn btn-danger" onClick={() => { confirmDialog.onConfirm(); closeConfirm(); }}>
                Yes, Unregister
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// the event card fun to use it in thecard displaying 
function EventCard({ event, isPast, onOpenDetails }) {
  // convert the event date to date format
  const eventDate = new Date(event.date);
  // detrimine no.of registrations and if no one regiter it will be zero
  const registrations = event.registered || 0;
  const description = (event.description || '').trim();
  const summary = description.length > 140 ? `${description.slice(0, 140).trimEnd()}…` : description;

  return (
    // if the event is past give it the class past
    <div
      className={`event-card ${isPast ? 'past' : ''}`}
      onClick={() => onOpenDetails(event.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetails(event.id);
        }
      }}
    >
      {/* make a square to put the date inside it */}
      <div className="event-date-badge">
        <span className="event-month">{format(eventDate, 'MMM')}</span>
        <span className="event-day">{format(eventDate, 'd')}</span>
      </div>
      <div className="event-content">
        <div className="event-card-header">
          <h3>{event.title}</h3>
        </div>
        {/* the event descrition */}
        <p className="event-description">{summary}</p>
        <div className="event-details">
          <span><HiClock /> {event.time}</span>
          <span><HiMapPin /> {event.location}</span>
          <span><HiUsers /> {registrations}/{event.capacity} attendees</span>
        </div>
        <div className="event-footer">
          {/* to display the name of the  organizer */}
          <span className="event-organizer">By {event.organizer}</span>
          <button type="button" className="event-details-toggle" onClick={(e) => {
            e.stopPropagation();
            onOpenDetails(event.id);
          }}>
            View details
          </button>
          {isPast && <span className="past-badge">Completed</span>}
        </div>
      </div>
    </div>
  );
}

function EventDetailsCard({ event, user, isPast, isRegistered, onRegister, onUnregister, onDelete, onClose }) {
  const eventDate = new Date(event.date);
  const registrations = event.registered || 0;
  const spotsLeft = event.capacity - registrations;
  const description = (event.description || '').trim() || 'No description provided.';

  return (
    <div className="event-modal-content">
      <div className="event-modal-header">
        <div>
          <div className="event-modal-eyebrow">Event details</div>
          <h3 id={`event-modal-title-${event.id}`}>{event.title}</h3>
        </div>
        <div className="event-modal-date">
          <span className="event-month">{format(eventDate, 'MMM')}</span>
          <span className="event-day">{format(eventDate, 'd')}</span>
        </div>
      </div>

      <p className="event-modal-description">{description}</p>

      <div className="event-modal-details">
        <div>
          <span className="detail-label">Time</span>
          <span className="detail-value">{event.time}</span>
        </div>
        <div>
          <span className="detail-label">Location</span>
          <span className="detail-value">{event.location}</span>
        </div>
        <div>
          <span className="detail-label">Attendees</span>
          <span className="detail-value">{registrations}/{event.capacity}</span>
        </div>
        <div>
          <span className="detail-label">Organizer</span>
          <span className="detail-value">{event.organizer}</span>
        </div>
        {event.category && (
          <div>
            <span className="detail-label">Category</span>
            <span className="detail-value">{event.category}</span>
          </div>
        )}
        <div>
          <span className="detail-label">Spots left</span>
          <span className="detail-value">{Math.max(spotsLeft, 0)}</span>
        </div>
      </div>

      <div className="event-modal-actions">
        {user?.role === 'admin' && (
          <button className="btn btn-danger" onClick={() => onDelete(event.id)}>
            <HiTrash /> Delete event
          </button>
        )}
        {!isPast && (
          isRegistered ? (
            <button className="btn btn-registered" onClick={() => onUnregister(event.id)}>
              <HiCheck /> Registered
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => onRegister(event.id)} disabled={spotsLeft <= 0}>
              {spotsLeft > 0 ? 'Register' : 'Full'}
            </button>
          )
        )}
        {isPast && <span className="past-badge">Completed</span>}
        <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
