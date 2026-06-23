// we put these 2 imports to make a confimarion message if the admin delete an announcemmet
import { useState, useEffect } from 'react'; 
import { createPortal } from 'react-dom'; 
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useNotifications } from '../../context/NotificationContext';
import { HiTrash, HiPlus, HiPencilSquare } from 'react-icons/hi2';
import './Admin.css';

export default function ManageAnnouncements() {
  // get the admin info
  const { user } = useAuth();
  // get all needed fun to use in this page 
  const { announcements, addAnnouncement, updateAnnouncement, deleteAnnouncement, loading } = useData();
  const notify = useNotifications();
  const isLoading = loading?.announcements;
  // we made this memory that control the apperance of the create announ box =, its default valur i s false
  const [showCreate, setShowCreate] = useState(false);
  // we made this memory to save the id of the announcememt we weiting now or if the id is null this mean we are creating new announcement
  const [editingAnnouncementId, setEditingAnnouncementId] = useState(null);
  // this memory save what the user write in the announcement title and content 
  const [form, setForm] = useState({ title: '', content: '' });
  const [saving, setSaving] = useState(false);

  //Confirmation  System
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

  // we made this fun to remove the content of the announcememnt if user successfully save or post the announcement
  const resetForm = () => {
    setForm({ title: '', content: '' });
    setEditingAnnouncementId(null);
    setShowCreate(false);
  };

  // this fun wirks inly when the admin click on submit or save buttons
  const handleSubmit = async (e) => {
    // to prevent the page from auto refresh
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    try {
      // if the admin is editing the announcement
      if (editingAnnouncementId) {
        // the system calls the update fun and send to it the new edits the admin made
        await updateAnnouncement(editingAnnouncementId, {
          title: form.title,
          content: form.content,
        });
        notify.success('Announcement updated successfully.');
        // then clears the edits the admin made
        resetForm();
        return;
      }
      // if we are not in editing the system calls the add announcement fun and give the admin the form of the announcement to fill and take the admin name 
      await addAnnouncement({
        ...form,
        author: user?.name || 'Admin',
      });
      notify.success('Announcement published successfully.');
      resetForm();
    } catch (err) {
      notify.error(err.message || 'Failed to save announcement');
    } finally {
      setSaving(false);
    }
  };
  
// thif fun works only when the admin click on the edit button 
// it tales the old announcemet info and put its id in editing memory  and copy the content of it and put it in the text box so the admin can edit it  
  const startEdit = (announcement) => {
    setEditingAnnouncementId(announcement.id);
    setForm({ title: announcement.title, content: announcement.content });
    setShowCreate(true);
  };

  // start drawimg the page 
  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Manage Announcements</h1>
        <button className="btn btn-primary" onClick={() => {
          // if the adding announcmemet form  is opened it display the cancel button and if the admin click on cancel it clear the form
          if (showCreate) {
            resetForm();
            // if the form was closed the system display the announcememt and the add announcment button
          } else {
            setShowCreate(true);
          }
        }}>
          <HiPlus /> {showCreate ? 'Cancel' : 'Add Announcement'}
        </button>
      </div>

        {/* the announcement form  */}
        {/* the system display the form only if the admin click on add announcment so the showcreate value become true   */}
      {showCreate && (
        <form className="admin-create-card" onSubmit={handleSubmit}>
          {/* we made an if condition to chack whether we are crateing an new ann or editing old one and based on that change the title of the form */}
          <h3 className="admin-form-title">{editingAnnouncementId ? 'Edit Announcement' : 'Create Announcement'}</h3>
          <div className="admin-create-grid">
            <div className="admin-field full">
              {/* make the text boxes for the title and the content and link them to the memory to save what the asmin write */}
              <label>Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Announcement title"
              />
            </div>
            <div className="admin-field full">
              <label>Content *</label>
              <textarea
                required
                rows={4}
                value={form.content}
                onChange={(e) => setForm(prev => ({ ...prev, content: e.target.value }))}
                placeholder="Write announcement details"
              />
            </div>
          </div>
          {/* the cancel button  */}
          <div className="admin-create-actions">
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : (editingAnnouncementId ? 'Save Changes' : 'Publish Announcement')}
            </button>
          </div>
        </form>
      )}

{/* the table we made in the design file to organize all announcement in it  */}
      <table className="admin-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Body</th>
            <th>Author</th>
            <th>Date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {/* we made a map to loop over the announcements to display each */}
          {announcements.map(ann => (
            <tr key={ann.id}>
              <td><strong>{ann.title}</strong></td>
              <td className="announcement-body-cell">{ann.content}</td>
              <td>{ann.author}</td>
              <td>{ann.date}</td>
              <td>
                {/* the buttons  */}
                <div className="action-btns">
                  {/* the edit button will display only if the admin who write the announcemment is the current one who is login  */}
                  {ann.author === user?.name && (
                    <button className="action-btn edit" onClick={() => startEdit(ann)} title="Edit your announcement">
                      <HiPencilSquare />
                    </button>
                  )}
                  {/* {the delete button ask first for confirmation */}
                  <button className="action-btn" onClick={() => requestConfirm('Delete Announcement', 'Are you sure you want to delete this announcement? This action cannot be undone.', () => deleteAnnouncement(ann.id))} title="Delete">
                    <HiTrash />
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {isLoading && (
            <tr>
              <td colSpan={5} style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                Loading announcements…
              </td>
            </tr>
          )}
          {/* if there are no announcmemets */}
          {!isLoading && announcements.length === 0 && (
            <tr>
              <td colSpan={5} style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                No announcements found
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* teh confirmation window */}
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