// we add the use state and the use effect to make the confirmation window appears whrn admin delete an event
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useNotifications } from '../../context/NotificationContext';
import { HiTrash, HiPlus, HiPencilSquare } from 'react-icons/hi2'; 
import './Admin.css';

export default function ManageEvents() {
  const EVENT_CATEGORIES = ['Reunion', 'Career', 'Workshop', 'Networking'];

  // get admin info
  const { user } = useAuth();
  // get all funs needed in this page
  const { events, addEvent, updateEvent, deleteEvent, loading } = useData(); 
  const notify = useNotifications();
  const isLoading = loading?.events;
  
  // the create event window its default value is false
  const [showCreate, setShowCreate] = useState(false);
  // save the id of the event being edid in the memory
  const [editingEventId, setEditingEventId] = useState(null); 
  const [saving, setSaving] = useState(false);
  
  // draw the event form 
  const [form, setForm] = useState({
    title: '',
    description: '',
    date: '',
    time: '',
    location: '',
    category: '',
    capacity: '',
  });

  // Confirmation  System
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
  
  // we made this fun to close the event form and clean it if the user click on save or post buttons
  const resetForm = () => {
    setForm({
      title: '', description: '', date: '', time: '', location: '', category: '', capacity: '',
    });
    setEditingEventId(null);
    setShowCreate(false);
  };

  // this fun only works if the admin click on post the event or save
  const handleSubmit = async (e) => {
    // prevents the auto refresh
    e.preventDefault();
    if (saving) return;

    setSaving(true);

    try {
      // if we are in the edit mode we get the the id of the event we are editiing  and the system calls the update fun and send to her the new edits 
      if (editingEventId) {
        await updateEvent(editingEventId, {
          ...form,
          capacity: Number.parseInt(form.capacity, 10) || 0,
        });
        notify.success('Event updated successfully.');
        resetForm();
        return;
      }

      // if there was no id to edt the event then we are now creatin a new event 
      await addEvent({
        ...form,
        organizer: user?.name || 'Admin',
        capacity: Number.parseInt(form.capacity, 10) || 0,
        registered: 0,
      });
      notify.success('Event created successfully.');
      resetForm();
    } catch (err) {
      notify.error(err.message || 'Failed to save event');
    } finally {
      setSaving(false);
    }
  };

  // this fun works whrn the admin click on edit event 
  // it takes the id of the evemt and save it in the memory so we the system know the admin edit which event
  const startEdit = (event) => {
    setEditingEventId(event.id);
    // then it takes the info in the old event and give it to the editing form in the textbox to enable editing 
    setForm({
      title: event.title || '',
      description: event.description || '',
      date: event.date || '',
      time: event.time || '',
      location: event.location || '',
      category: event.category || '',
      capacity: event.capacity || '',
    });
    setShowCreate(true);
  };

  // start drawing the event page
  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Manage Events</h1>
        {/* // if the adding event form  is opened it display the cancel button and if the admin click on cancel it clear the form */}
        <button className="btn btn-primary" onClick={() => {
          if (showCreate) {
            resetForm();
            // if the form was closed the system display the event and the add event button
          } else {
            setShowCreate(true);
          }
        }}>
          <HiPlus /> {showCreate ? 'Cancel' : 'Add Event'}
        </button>
      </div>

        {/*  {/* the event form  */}
        {/* the system display the form only if the admin click on add event so the showcreate value become true   */}
      {showCreate && (
        <form className="admin-create-card" onSubmit={handleSubmit}>
          {/* we made an if condition to chack whether we are crateing an new event or editing old one and based on that change the title of the form */}
          <h3 className="admin-form-title">{editingEventId ? 'Edit Event' : 'Create Event'}</h3>
          <div className="admin-create-grid two-col">
            <div className="admin-field full">
              {/* make the text boxes for the creating event form and link them to the memory to save what the admin write */}
              <label>Event Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter event title"
              />
            </div>
            <div className="admin-field full">
              <label>Description *</label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Describe the event"
              />
            </div>
            <div className="admin-field">
              <label>Date *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm(prev => ({ ...prev, date: e.target.value }))}
              />
            </div>
            <div className="admin-field">
              <label>Time *</label>
              <input
                type="time"
                required
                value={form.time}
                onChange={(e) => setForm(prev => ({ ...prev, time: e.target.value }))}
              />
            </div>
            <div className="admin-field">
              <label>Location *</label>
              <input
                required
                value={form.location}
                onChange={(e) => setForm(prev => ({ ...prev, location: e.target.value }))}
                placeholder="Event location"
              />
            </div>
            <div className="admin-field">
              <label>Category *</label>
              <select
                required
                value={form.category}
                onChange={(e) => setForm(prev => ({ ...prev, category: e.target.value }))}
              >
                <option value="" disabled>Select category</option>
                {EVENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </div>
            <div className="admin-field">
              <label>Capacity</label>
              <input
                type="number"
                min="0"
                value={form.capacity}
                onChange={(e) => setForm(prev => ({ ...prev, capacity: e.target.value }))}
                placeholder="Max attendees"
              />
            </div>
          </div>

          {/* the buttons */}
          <div className="admin-create-actions">
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : (editingEventId ? 'Save Changes' : 'Create Event')}
            </button>
          </div>
        </form>
      )}

{/* the table we made in the design file to organize all events in it  */}
      <table className="admin-table">
        <thead>
          <tr>
            <th>Event</th>
            <th>Date</th>
            <th>Time</th>
            <th>Location</th>
            <th>Attendees</th>
            <th>Organizer</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {/* we made a map to loop over the events to display each */}
          {events.map(event => (
            <tr key={event.id}>
              <td><strong>{event.title}</strong></td>
              <td>{event.date}</td>
              <td>{event.time}</td>
              <td>{event.location}</td>
              <td>{event.registered || 0}/{event.capacity}</td>
              <td>{event.organizer}</td>
              <td>
                <div className="action-btns">
                  {/* the edit button */}
                  <button className="action-btn edit" onClick={() => startEdit(event)} title="Edit event">
                    <HiPencilSquare />
                  </button>
                  {/* the delete button the are connected to the confirmation message */}
                  <button className="action-btn" onClick={() => requestConfirm('Delete Event', 'Are you sure you want to delete this event?', () => deleteEvent(event.id))} title="Delete event">
                    <HiTrash />
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {isLoading && (
            <tr>
              <td colSpan={7} style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                Loading events…
              </td>
            </tr>
          )}
          {/* if there are no events */}
          {!isLoading && events.length === 0 && (
            <tr>
              <td colSpan={7} style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                No events found
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* the confirmation window */}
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