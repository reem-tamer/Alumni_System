// import use stater to make a temporary memory to save the settings the admin change
import { useState } from 'react';
// the admin info
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { HiCog6Tooth, HiShieldCheck, HiBell, HiPaintBrush } from 'react-icons/hi2';
// link it with the admin design page
import './Admin.css';

export default function AdminSettings() {
  // extraxt the user info 
  const { user } = useAuth();
  const notify = useNotifications();
  // we made a memory for the settings 
  const [settings, setSettings] = useState({
    siteName: 'EUI Alumni System',
    registrationOpen: true,
    emailNotifications: true,
    maxPostsPerDay: 10,
    maintenanceMode: false,
  });

  // we amde that toggle to make a true false buttons 
  const handleToggle = (key) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // start building the settings page 
  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Settings</h1>
        <p>Configure system settings</p>
      </div>

      {/* we made a grid so all settings elements will be in it */}
      <div className="settings-grid">
        <div className="settings-card">
          <div className="settings-card-header">
            <HiCog6Tooth className="settings-icon" />
            <h3>General Settings</h3>
          </div>
          <div className="settings-body">
            <div className="setting-row">
              <div>
                <span className="setting-label">Site Name</span>
                <span className="setting-desc">The display name of the alumni system</span>
              </div>
              <input
              // the field of changing the name of the website 
                className="setting-input"
                // the new name will be linked to  the memory
                value={settings.siteName}
                onChange={e => setSettings({...settings, siteName: e.target.value})}
              />
            </div>
            <div className="setting-row">
              <div>
                <span className="setting-label">Open Registration</span>
                <span className="setting-desc">Allow new alumni to register</span>
              </div>
              {/* we will use the toggle fun we made to change buttin state true or false when the admin cick on it */}
              <label className="toggle">
                <input type="checkbox" checked={settings.registrationOpen} onChange={() => handleToggle('registrationOpen')} />
                <span className="toggle-slider" />
              </label>
            </div>
            <div className="setting-row">
              <div>
                <span className="setting-label">Max Posts Per Day</span>
                <span className="setting-desc">Limit posts per user per day</span>
              </div>
              {/* we made the field is number type to allow only to enter num */}
              <input
                type="number"
                className="setting-input small"
                value={settings.maxPostsPerDay}
                // when user change the number  we make sure that the admin write right integer number and if he remove all value we
                //  put a default zero to not make ethe system crash
                onChange={e => setSettings({...settings, maxPostsPerDay: parseInt(e.target.value) || 0})}
              />
            </div>
          </div>
        </div>

        <div className="settings-card">
          <div className="settings-card-header">
            <HiBell className="settings-icon" />
            <h3>Notifications</h3>
          </div>
          <div className="settings-body">
            <div className="setting-row">
              <div>
                <span className="setting-label">Email Notifications</span>
                <span className="setting-desc">Send email updates to alumni</span>
              </div>
              {/* we use toggle here to make an option true or false */}
              <label className="toggle">
                <input type="checkbox" checked={settings.emailNotifications} onChange={() => handleToggle('emailNotifications')} />
                <span className="toggle-slider" />
              </label>
            </div>
          </div>
        </div>

        <div className="settings-card">
          <div className="settings-card-header">
            <HiShieldCheck className="settings-icon" />
            <h3>Maintenance</h3>
          </div>
          <div className="settings-body">
            <div className="setting-row">
              <div>
                <span className="setting-label">Maintenance Mode</span>
                <span className="setting-desc">Temporarily disable the site for maintenance</span>
              </div>
              <label className="toggle">
                <input type="checkbox" checked={settings.maintenanceMode} onChange={() => handleToggle('maintenanceMode')} />
                <span className="toggle-slider" />
              </label>
            </div>
          </div>
        </div>
      </div>

    {/* save settings button  */}
      <div className="settings-save">
        {/* when admin click on it it make an alert saved */}
        <button className="btn btn-primary" onClick={() => notify.success('Settings saved successfully.')}>
          Save Settings
        </button>
      </div>
    </div>
  );
}
