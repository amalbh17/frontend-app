// Home.jsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Home = () => {
  const [user, setUser] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Récupérer les données utilisateur au chargement
    const userData = localStorage.getItem('user');
    console.log('📋 Données utilisateur dans Home:', userData);
    
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        setUser(parsedUser);
      } catch (error) {
        console.error('❌ Erreur parsing user data:', error);
        localStorage.removeItem('user');
        navigate('/login');
      }
    } else {
      console.log('❌ Aucun utilisateur connecté, redirection...');
      navigate('/login');
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    navigate('/login');
  };

  if (!user) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="text-xl">Chargement...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      {/* En-tête */}
      <header className="bg-white shadow-sm rounded-lg p-4 mb-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-800">
            Tableau de Bord
          </h1>
          <button
            onClick={handleLogout}
            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg"
          >
            Déconnexion
          </button>
        </div>
      </header>

      {/* Informations utilisateur */}
      <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Informations du profil</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-600">Nom</label>
            <p className="mt-1 text-lg">{user.nom || 'Non spécifié'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600">Prénom</label>
            <p className="mt-1 text-lg">{user.prenom || 'Non spécifié'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600">Email</label>
            <p className="mt-1 text-lg">{user.email || 'Non spécifié'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600">Rôle</label>
            <p className="mt-1 text-lg">
              {user.role || (user.id ? 'Responsable' : 'Enseignant')}
            </p>
          </div>
        </div>
      </div>

      {/* Actions rapides */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-semibold mb-3">Gestion des cours</h3>
          <p className="text-gray-600 mb-4">Consulter et gérer les cours</p>
          <button className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded">
            Voir les cours
          </button>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-semibold mb-3">Étudiants</h3>
          <p className="text-gray-600 mb-4">Gérer les étudiants</p>
          <button className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded">
            Gérer étudiants
          </button>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-semibold mb-3">Paramètres</h3>
          <p className="text-gray-600 mb-4">Modifier votre profil</p>
          <button className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded">
            Paramètres
          </button>
        </div>
      </div>
    </div>
  );
};

export default Home;