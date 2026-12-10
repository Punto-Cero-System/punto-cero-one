{profile.picture ? (
        <img src={profile.picture} alt={profile.name} referrerPolicy="no-referrer" data-testid="profile-avatar"
          style={{ width: 160, height: 160, borderRadius: '50%', objectFit: 'cover', border: '4px solid #FFFFFF', boxShadow: '0 8px 24px rgba(11,31,58,0.15)' }} />
      ) : (