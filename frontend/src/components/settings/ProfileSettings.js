import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';

const COUNTRY_CODES = [
  { code: '+91', country: 'IN' },
  { code: '+1', country: 'US' },
  { code: '+44', country: 'UK' },
  { code: '+49', country: 'DE' },
  { code: '+33', country: 'FR' },
  { code: '+86', country: 'CN' },
  { code: '+81', country: 'JP' },
  { code: '+61', country: 'AU' },
  { code: '+1', country: 'CA' },
  { code: '+55', country: 'BR' }
];

function formatDateForInput(dateString) {
  if (!dateString || dateString === 'Not specified' || dateString === 'Invalid date') return '';
  try {
    if (dateString.includes('/')) {
      const [day, month, year] = dateString.split('/');
      if (year && month && day) {
        return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
      }
    }
    if (dateString.includes('-') && dateString.length === 10) {
      return dateString;
    }
    const date = new Date(dateString);
    if (!isNaN(date.getTime())) {
      return date.toISOString().split('T')[0];
    }
    return '';
  } catch {
    return '';
  }
}

function formatPhoneNumber(value, countryCode) {
  const cleaned = value.replace(/\D/g, '');
  if (countryCode === '+91') {
    if (cleaned.length <= 5) return cleaned;
    if (cleaned.length <= 8) return `${cleaned.slice(0, 5)}-${cleaned.slice(5)}`;
    return `${cleaned.slice(0, 5)}-${cleaned.slice(5, 8)}-${cleaned.slice(8, 10)}`;
  }
  if (cleaned.length <= 3) return cleaned;
  if (cleaned.length <= 6) return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
  if (cleaned.length <= 10) return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6, 10)}`;
}

function validatePhoneNumber(phone, countryCode) {
  if (!phone) return true;
  const cleaned = phone.replace(/\D/g, '');
  if (countryCode === '+91') {
    return cleaned.length === 10 && /^[6-9]/.test(cleaned);
  }
  return cleaned.length >= 7 && cleaned.length <= 15;
}

function resizeImage(file, maxWidth = 150, quality = 0.7) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      const size = Math.min(img.width, img.height);
      canvas.width = maxWidth;
      canvas.height = maxWidth;
      ctx.drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, maxWidth, maxWidth);
      canvas.toBlob(resolve, 'image/jpeg', quality);
    };
    img.src = URL.createObjectURL(file);
  });
}

export default function ProfileSettings() {
  const { user, updateProfile } = useAuth();
  const { formatDate } = useSettings();
  const toast = useToast();

  const [localProfile, setLocalProfile] = useState(user || {});
  const [profilePicturePreview, setProfilePicturePreview] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    setLocalProfile(user || {});
  }, [user]);

  const handleProfileSave = async () => {
    try {
      const result = await updateProfile(localProfile);
      if (result?.success) {
        setIsEditing(false);
        toast.success('Profile updated successfully!');
      } else {
        toast.error(result?.error || 'Failed to update profile');
      }
    } catch (error) {
      console.error('Failed to save profile:', error);
      toast.error('Failed to update profile');
    }
  };

  const handlePhoneNumberChange = (e) => {
    const countryCode = localProfile?.countryCode || '+91';
    const formatted = formatPhoneNumber(e.target.value, countryCode);
    setLocalProfile((prev) => ({ ...prev, phone: formatted }));
  };

  const handleProfilePictureChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Please select a valid image file');
      return;
    }
    try {
      const resizedBlob = await resizeImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePicturePreview(reader.result);
        setLocalProfile((prev) => ({ ...prev, profilePicture: reader.result }));
        toast.success('Profile picture updated!');
      };
      reader.readAsDataURL(resizedBlob);
    } catch {
      toast.error('Failed to process image');
    }
  };

  return (
    <div>
      <div className="section-header" style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: '600', color: 'var(--gray-900)' }}>Profile Information</h2>
        <button onClick={() => (isEditing ? handleProfileSave() : setIsEditing(true))} className="btn btn-primary">
          {isEditing ? 'Save Changes' : 'Edit Profile'}
        </button>
      </div>

      <div className="profile-hero">
        <div style={{ position: 'relative' }}>
          <div
            style={{
              width: '100px',
              height: '100px',
              borderRadius: '50%',
              ...(profilePicturePreview || localProfile?.profilePicture
                ? {
                    backgroundImage: `url("${profilePicturePreview || localProfile?.profilePicture}")`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center'
                  }
                : {
                    backgroundColor: 'var(--gray-300)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '2rem',
                    color: '#9ca3af'
                  }),
              border: '3px solid #ffffff',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
            }}
          >
            {!profilePicturePreview && !localProfile?.profilePicture && 'U'}
          </div>
          {isEditing && (
            <label
              style={{
                position: 'absolute',
                bottom: '0',
                right: '0',
                background: '#3b82f6',
                color: 'white',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: '0.875rem',
                boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)'
              }}
            >
              +
              <input type="file" accept="image/*" onChange={handleProfilePictureChange} style={{ display: 'none' }} />
            </label>
          )}
        </div>
        <div>
          <h3 style={{ fontSize: '1.125rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--gray-900)' }}>
            {localProfile?.name || 'User'}
          </h3>
          <p style={{ color: 'var(--gray-600)', marginBottom: '0.5rem' }}>{localProfile?.email || 'user@example.com'}</p>
          <p style={{ color: 'var(--gray-500)', fontSize: '0.875rem' }}>{localProfile?.occupation || 'Not specified'}</p>
        </div>
      </div>

      <div className="form-grid-2">
        <div className="form-group">
          <label htmlFor="profile-name" className="form-label">Full Name</label>
          <input
            id="profile-name"
            type="text"
            className="form-input"
            value={localProfile?.name || ''}
            onChange={(e) => setLocalProfile((prev) => ({ ...prev, name: e.target.value }))}
            disabled={!isEditing}
          />
        </div>

        <div className="form-group" style={{ position: 'relative' }}>
          <label htmlFor="profile-email" className="form-label">Email Address</label>
          <input
            id="profile-email"
            type="email"
            className="form-input"
            value={localProfile?.email || ''}
            disabled
            title="Email cannot be changed as it's your account identifier"
            style={{ backgroundColor: 'var(--bg-secondary)', cursor: 'not-allowed', opacity: 0.7 }}
          />
        </div>

        <div className="form-group">
          <label htmlFor="profile-phone" className="form-label">Phone Number</label>
          <div className="phone-row">
            <select
              aria-label="Country code"
              className="form-input"
              value={localProfile?.countryCode || '+91'}
              onChange={(e) => setLocalProfile((prev) => ({ ...prev, countryCode: e.target.value }))}
              disabled={!isEditing}
            >
              {COUNTRY_CODES.map((country) => (
                <option key={`${country.code}-${country.country}`} value={country.code}>
                  {country.country} {country.code}
                </option>
              ))}
            </select>
            <input
              id="profile-phone"
              type="tel"
              className={`form-input ${localProfile?.phone && !validatePhoneNumber(localProfile.phone, localProfile?.countryCode || '+91') ? 'error' : ''}`}
              value={localProfile?.phone || ''}
              onChange={handlePhoneNumberChange}
              disabled={!isEditing}
              placeholder={localProfile?.countryCode === '+91' ? '98765-432-10' : 'Enter phone number'}
              maxLength={localProfile?.countryCode === '+91' ? 12 : 15}
              style={{ flex: 1 }}
            />
          </div>
          {localProfile?.phone && !validatePhoneNumber(localProfile.phone, localProfile?.countryCode || '+91') && (
            <small className="error-text" style={{ marginTop: '0.25rem', color: 'var(--error-color, #e74c3c)' }}>
              {localProfile?.countryCode === '+91'
                ? 'Please enter a valid 10-digit Indian mobile number (starting with 6-9)'
                : 'Please enter a valid phone number'}
            </small>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="profile-dob" className="form-label">Date of Birth</label>
          {isEditing ? (
            <input
              id="profile-dob"
              type="date"
              className="form-input"
              value={formatDateForInput(localProfile?.dateOfBirth)}
              onChange={(e) => setLocalProfile((prev) => ({ ...prev, dateOfBirth: e.target.value }))}
              max={new Date().toISOString().split('T')[0]}
              min="1900-01-01"
            />
          ) : (
            <input id="profile-dob" type="text" className="form-input" value={formatDate(localProfile?.dateOfBirth)} disabled placeholder="DD/MM/YYYY" />
          )}
        </div>

        <div className="form-group">
          <label htmlFor="profile-occupation" className="form-label">Occupation</label>
          <input
            id="profile-occupation"
            type="text"
            className="form-input"
            value={localProfile?.occupation || ''}
            onChange={(e) => setLocalProfile((prev) => ({ ...prev, occupation: e.target.value }))}
            disabled={!isEditing}
            placeholder="Your profession"
          />
        </div>

        <div className="form-group">
          <label htmlFor="profile-currency" className="form-label">Currency</label>
          <select
            id="profile-currency"
            className="form-input"
            value={localProfile?.currency || 'USD'}
            onChange={(e) => setLocalProfile((prev) => ({ ...prev, currency: e.target.value }))}
            disabled={!isEditing}
          >
            <option value="USD">USD - US Dollar</option>
            <option value="EUR">EUR - Euro</option>
            <option value="GBP">GBP - British Pound</option>
            <option value="INR">INR - Indian Rupee</option>
            <option value="CAD">CAD - Canadian Dollar</option>
            <option value="AUD">AUD - Australian Dollar</option>
          </select>
        </div>
      </div>

      <div className="form-group" style={{ marginTop: '1.5rem' }}>
        <label htmlFor="profile-bio" className="form-label">Bio</label>
        <textarea
          id="profile-bio"
          className="form-input"
          value={localProfile?.bio || ''}
          onChange={(e) => setLocalProfile((prev) => ({ ...prev, bio: e.target.value }))}
          disabled={!isEditing}
          rows="3"
          placeholder="Tell us about yourself..."
          style={{ resize: 'vertical', minHeight: '80px' }}
        />
      </div>
    </div>
  );
}

