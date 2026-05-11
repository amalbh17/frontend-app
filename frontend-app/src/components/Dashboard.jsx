import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import axios from 'axios';
import './Dashboard.css';

const Dashboard = () => {
  const [enseignant, setEnseignant] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [voeuxEnseignant, setVoeuxEnseignant] = useState([]);
  const [chargeSurveillance, setChargeSurveillance] = useState(5);
  const [sessionsExamen, setSessionsExamen] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [surveillantsManuels, setSurveillantsManuels] = useState({});
  const [message, setMessage] = useState('');
  const [matieresEnseignant, setMatieresEnseignant] = useState([]);
  const [notification, setNotification] = useState({ show: false, message: '', type: '' });
  const [validationEffectuee, setValidationEffectuee] = useState(false); 

  const navigate = useNavigate();

  // Fonction pour afficher les notifications
  const showNotification = (message, type = 'info') => {
    setNotification({ show: true, message, type });
    setTimeout(() => {
      setNotification({ show: false, message: '', type: '' });
    }, 5000);
  };

  const validerVoeux = async () => {
    if (!enseignant) return;

    const payload = {
      voeuxIds: voeuxEnseignant.map(v => v.id),
      nomValidateur: "Admin" 
    };

    console.log("Payload validation :", payload);

    try {
      const response = await fetch(
        `http://localhost:8080/api/voeux/enseignant/${enseignant.id}/valider`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Erreur lors de la validation");
      }

      const data = await response.json();

      // Afficher les détails des vœux validés
      if (data.voeuxValides && data.voeuxValides.length > 0) {
        const messageVoeux = data.voeuxValides
          .map(v => `${v.matiere || 'Matière'} - ${v.date} - ${v.hDebut || 'Heure'} à ${v.hFin || 'Heure'}`)
          .join('\n');
        
        showNotification(`Vos vœux ont été validés avec succès !\n${messageVoeux}`, 'success');
      } else {
        showNotification("Vos vœux ont été validés avec succès !", 'success');
      }

      // Marquer la validation comme effectuée
      setValidationEffectuee(true);

      console.log("Vœux validés :", data.voeuxValides);

      // Recharger les vœux pour s'assurer qu'ils sont marqués comme validés
      await chargerVoeux();

    } catch (error) {
      console.error("Erreur :", error);
      showNotification(`Erreur lors de la validation: ${error.message}`, 'error');
    }
  };

  const getEnseignantId = () => {
    const enseignantData = localStorage.getItem('enseignant');
    if (enseignantData) {
      try {
        const parsedEnseignant = JSON.parse(enseignantData);
        console.log(" getEnseignantId - ID trouvé:", parsedEnseignant.id);
        
        if (parsedEnseignant.id) {
          return parsedEnseignant.id;
        } else if (parsedEnseignant.enseignant && parsedEnseignant.enseignant.id) {
          return parsedEnseignant.enseignant.id;
        } else {
          console.warn(" Aucun ID trouvé dans l'objet enseignant");
          return null;
        }
      } catch (error) {
        console.error(" Erreur parsing dans getEnseignantId:", error);
        return null;
      }
    }
    return null;
  };

  const getVoeuxSafely = () => {
    return Array.isArray(voeuxEnseignant) ? voeuxEnseignant : [];
  };

  // Calendrier
  const formatDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const isToday = (date) => formatDate(date) === formatDate(new Date());

  const getDaysInMonth = (date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const getFirstDayOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1).getDay();

  const navigateMonth = (dir) => {
    setCurrentMonth(prev => {
      const newMonth = new Date(prev);
      newMonth.setMonth(prev.getMonth() + dir);
      return newMonth;
    });
  };

  const getSessionsForDate = (dateString) => {
    return sessionsExamen.filter(s => s && s.date === dateString);
  };

  // Fonction pour vérifier si une session est pour une matière de l'enseignant
  const isEnseignantMatiereSession = (session) => {
    if (!session || !enseignant) return false;
    
    // Vérifier si l'enseignant est l'enseignant de la matière
    if (session.matiere?.enseignantId === enseignant.id) {
      return true;
    }
    
    // Vérifier dans la liste des matières de l'enseignant
    const matiereId = session.matiere?.id;
    const matiereNom = session.matiere?.nom;
    const enseigneCetteMatiere = matieresEnseignant.some(m => 
      m.id === matiereId || m.nom === matiereNom
    );
    
    return enseigneCetteMatiere;
  };

  // Fonction pour compter combien de sessions sont des matières de l'enseignant pour une date donnée
  const countSessionsEnseignantMatiere = (dateString) => {
    const sessions = getSessionsForDate(dateString);
    return sessions.filter(session => isEnseignantMatiereSession(session)).length;
  };

  const generateCalendar = () => {
    const daysInMonth = getDaysInMonth(currentMonth);
    const firstDay = getFirstDayOfMonth(currentMonth);
    const calendar = [];

    for (let i = 0; i < firstDay; i++) {
      calendar.push(<div key={`empty-${i}`} className="calendar-day empty"></div>);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
      const dateString = formatDate(date);
      const daySessions = getSessionsForDate(dateString);
      const hasSessions = daySessions.length > 0;
      const isPast = date < new Date().setHours(0,0,0,0);
      
      // Vérifier si parmi les sessions du jour, certaines sont des matières de l'enseignant
      const enseignantMatiereCount = countSessionsEnseignantMatiere(dateString);
      const hasEnseignantMatiereSessions = enseignantMatiereCount > 0;

      calendar.push(
        <div 
          key={day} 
          className={`calendar-day ${isToday(date) ? 'today' : ''} ${selectedDate === dateString ? 'selected' : ''} ${hasSessions ? 'has-sessions' : ''} ${isPast ? 'past-day' : ''} ${hasEnseignantMatiereSessions ? 'enseignant-matiere-day' : ''}`}
          onClick={() => !isPast && setSelectedDate(dateString)}
        >
          <div className="day-number">{day}</div>
          {hasSessions && (
            <div className="session-indicator-container">
              <div className="session-indicator">
                {daySessions.length} session{daySessions.length > 1 ? 's' : ''}
              </div>
              {hasEnseignantMatiereSessions && (
                <div className="enseignant-matiere-indicator">
                  {enseignantMatiereCount} vos matières
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    return calendar;
  };

  // Fonction getMatiereNom
  const getMatiereNom = (session, enseignantId) => {
    if (!session || !session.matiere) {
      return "Matière inconnue";
    }
    
    console.log("=== DEBUG getMatiereNom ===", {
      sessionId: session.id,
      matiere: session.matiere,
      enseignantId: enseignantId,
      matieresEnseignantCount: matieresEnseignant.length,
      matieresEnseignant: matieresEnseignant
    });
    
    if (session.matiere.enseignantId === enseignantId) {
      return session.matiere.nom || "Matière inconnue";
    }

    const matiereId = session.matiere.id;
    const matiereNom = session.matiere.nom;
    
    const estSaMatiere = matieresEnseignant.some(m => 
      m.id === matiereId || m.nom === matiereNom
    );
    
    if (estSaMatiere) {
      console.log("✓ Méthode 2: Matière trouvée dans matieresEnseignant");
      return session.matiere.nom || "Matière inconnue";
    }
    
    return "Matière inconnue";
  };

  const chargerMatieresEnseignant = async (enseignantId) => {
    try {
      const response = await axios.get(`http://localhost:8080/api/enseignants/${enseignantId}/matieres`);
      if (Array.isArray(response.data)) {
        setMatieresEnseignant(response.data);
        console.log("Matières chargées pour l'enseignant:", response.data);
      }
    } catch (error) {
      console.log("Impossible de charger les matières spécifiques, tentative alternative...");
      
      const voeuxResponse = await axios.get(`http://localhost:8080/api/voeux/enseignant/${enseignantId}`);
      if (Array.isArray(voeuxResponse.data)) {
        const matieresUniques = [];
        voeuxResponse.data.forEach(voeu => {
          if (voeu.seance?.matiere && !matieresUniques.some(m => m.id === voeu.seance.matiere.id)) {
            matieresUniques.push(voeu.seance.matiere);
          }
        });
        setMatieresEnseignant(matieresUniques);
      }
    }
  };

  const verifierEligibiliteSession = (session) => {
    const voeux = getVoeuxSafely();
    const enseignantId = getEnseignantId();
    
    if (!enseignantId) return { eligible: false, message: "Non connecté", statut: "NON_CONNECTE" };
    if (!session) return { eligible: false, message: "Session invalide", statut: "ERREUR" };

    // Vérifier si la validation a déjà été effectuée
    if (validationEffectuee) {
      return { eligible: false, message: "Vœux déjà validés", statut: "DEJA_VALIDE" };
    }

    // Vérifier si l'enseignant enseigne la matière de cette séance
    if (isEnseignantMatiereSession(session)) {
      return { eligible: false, message: "Tu ne peux pas choisir cette matière, tu es l'enseignant de cette matière", statut: "ENSEIGNANT_MATIERE" };
    }

    // Vérifier si déjà exprimé
    const dejaExprime = voeux.some(v => (v.seance?.id === session.id) || (v.seanceId === session.id));
    if (dejaExprime) return { eligible: false, message: "Vœu déjà exprimé", statut: "DEJA_EXPRIME" };

    // Vérifier charge max
    if (voeux.length >= chargeSurveillance) return { eligible: false, message: "Charge max atteinte", statut: "CHARGE_MAX" };

    // Vérifier date passée
    if (new Date(session.date) < new Date().setHours(0,0,0,0)) return { eligible: false, message: "Date passée", statut: "DATE_PASSEE" };

    // Vérifier saturation
    const surveillantsActuels = surveillantsManuels[session.id] || 0;
    const placesRestantes = (session.nbSurveillantsNecessaires || 1) - surveillantsActuels;

    if (placesRestantes <= 0) {
      return { eligible: false, message: "Séance saturée", statut: "SATUREE" };
    }

    return { eligible: true, message: "Disponible", statut: "DISPONIBLE" };
  };

  const getStatutSession = (session) => {
    const elig = verifierEligibiliteSession(session);
    const statuts = {
      'RESPONSABLE': { texte: 'RESPONSABLE', classe: 'responsable', icone: '👤' },
      'DISPONIBLE': { texte: 'CHOISIR', classe: 'disponible', icone: '✅' },
      'DEJA_EXPRIME': { texte: 'DÉJÀ EXPRIMÉ', classe: 'deja-exprime', icone: '📝' },
      'SATUREE': { texte: 'SATURÉE', classe: 'saturee', icone: '🚫' },
      'CHARGE_MAX': { texte: 'CHARGE MAX', classe: 'charge-max', icone: '⚖️' },
      'DATE_PASSEE': { texte: 'DATE PASSÉE', classe: 'date-passee', icone: '📅' },
      'NON_CONNECTE': { texte: 'NON CONNECTÉ', classe: 'non-connecte', icone: '🔒' },
      'ERREUR': { texte: 'ERREUR', classe: 'erreur', icone: '❌' },
      'ENSEIGNANT_MATIERE': { texte: 'ENSEIGNANT', classe: 'enseignant-matiere', icone: '👨‍🏫' },
      'DEJA_VALIDE': { texte: 'VALIDÉS', classe: 'deja-valide', icone: '🔒' }
    };
    return { ...statuts[elig.statut], eligible: elig.eligible, statutCode: elig.statut };
  };

  const chargerVoeux = async () => {
    const enseignantId = getEnseignantId();
    if (!enseignantId) return;

    try {
      const response = await axios.get(`http://localhost:8080/api/voeux/enseignant/${enseignantId}`);
      if (Array.isArray(response.data)) {
        setVoeuxEnseignant(response.data);
        console.log('📋 Voeux chargés:', response.data.length);
        
        // Vérifier si les vœux sont déjà validés
        const voeuxValides = response.data.filter(v => v.valide === true);
        if (voeuxValides.length > 0) {
          setValidationEffectuee(true);
        }
        
        const nouveauxCompteurs = {};
        response.data.forEach(voeu => {
          const seanceId = voeu.seance?.id || voeu.seanceId;
          if (seanceId) {
            nouveauxCompteurs[seanceId] = (nouveauxCompteurs[seanceId] || 0) + 1;
          }
        });
        
        setSurveillantsManuels(prev => ({
          ...prev,
          ...nouveauxCompteurs
        }));
      } else {
        setVoeuxEnseignant([]);
      }
    } catch (error) {
      console.error('Erreur chargement voeux:', error);
      setVoeuxEnseignant([]);
    }
  };

  const chargerDonneesEnseignant = async (enseignantId) => {
    try {
      setLoading(true);
     
      await chargerMatieresEnseignant(enseignantId);

      const seancesResponse = await axios.get('http://localhost:8080/api/seances');
      const seancesData = Array.isArray(seancesResponse.data) ? seancesResponse.data : [];

      const seancesFormatees = seancesData.map(seance => {
        let horaireDebut = "09:00";
        let horaireFin = "11:00";
        
        if (seance.horaire) {
          if (typeof seance.horaire === 'object') {
            horaireDebut = seance.horaire.debut || "09:00";
            horaireFin = seance.horaire.fin || "11:00";
          } else if (typeof seance.horaire === 'string') {
            const horaires = seance.horaire.split(' - ');
            if (horaires.length === 2) {
              horaireDebut = horaires[0];
              horaireFin = horaires[1];
            }
          }
        }

        const matiere = seance.matiere || { 
          nom: "Matière inconnue",
          enseignantId: null 
        };
        
        if (matiere && !matiere.enseignantId) {
          matiere.enseignantId = seance.matiere?.enseignant?.id || 
                                seance.matiere?.enseignantId || 
                                seance.enseignantId || 
                                null;
        }

        return {
          id: seance.id,
          date: seance.date,
          horaire: { debut: horaireDebut, fin: horaireFin },
          matiere: matiere,
          salle: seance.salle || "Salle non définie",
          nbSurveillantsNecessaires: seance.nbSurveillantsNecessaires || 2,
          nbSurveillantsInscrits: 0,
          estResponsable: seance.estResponsable || false
        };
      });

      setSessionsExamen(seancesFormatees);
      await chargerVoeux();

      try {
        const chargeResponse = await axios.get(
          `http://localhost:8080/api/enseignants/${enseignantId}/charge-max`
        );

        if (chargeResponse.data && chargeResponse.data.charge_surveillance != null) {
          setChargeSurveillance(chargeResponse.data.charge_surveillance);
        } else {
          console.log(" Charge reçue du backend :", chargeResponse.data);
          setChargeSurveillance(5);
        }
      } catch (error) {
        console.error("Erreur lors du chargement de la charge maximale :", error);
        setChargeSurveillance(5);
      }
    } catch (error) {
      console.error("Erreur lors du chargement des données :", error);
      setChargeSurveillance(5);
    } finally {
      setLoading(false);
    }
  }; 

  const handleExprimerVoeu = async (session) => {
    const elig = verifierEligibiliteSession(session);
    if (!elig.eligible) {
      showNotification(elig.message, 'warning');
      return;
    }

    try {
      console.log(' Tentative backend - Session:', session.id);

      const response = await axios.post(
        'http://localhost:8080/api/voeux/exprimer',
        {
          enseignantId: getEnseignantId(),
          seanceId: session.id
        }
      );

      console.log(" Backend OK - Vœu enregistré");
      const nouveauVoeu = {
        id: response.data.id,
        enseignantId: getEnseignantId(),
        seanceId: session.id,
        seance: session,
        source: "backend"
      };
      
      setVoeuxEnseignant(prev => [...prev, nouveauVoeu]);

      setSurveillantsManuels(prev => ({
        ...prev,
        [session.id]: (prev[session.id] || 0) + 1
      }));

      showNotification("Vœu exprimé avec succès !", 'success');
    } catch (error) {
      console.error(" Erreur backend:", error.response?.data);
      
      // Message d'erreur spécifique pour l'enseignant de la matière
      if (error.response?.data?.message?.includes("enseignant") || 
          error.response?.status === 403) {
        showNotification("Tu ne peux pas choisir cette matière, tu es l'enseignant de cette matière", 'error');
      } else {
        showNotification("Vœu refusé : " + (error.response?.data?.message || "Conflit ou matière interdite"), 'error');
      }
    }
  };

  const handleRetirerVoeu = async (voeuId) => {
    // Vérifier si la validation a été effectuée
    if (validationEffectuee) {
      showNotification("Impossible de retirer un vœu après validation", 'warning');
      return;
    }

    try {
      console.log('🗑️ Retrait voeu:', voeuId);

      const voeuARetirer = voeuxEnseignant.find(v => v.id === voeuId);

      if (!voeuARetirer) {
        showNotification("Vœu introuvable dans l'interface", 'warning');
        return;
      }

      const seanceId = voeuARetirer.seance?.id;

      try {
        await axios.delete(`http://localhost:8080/api/voeux/${voeuId}`);
        console.log(" Vœu supprimé dans la base");
      } catch (error) {
        console.error(" Erreur backend:", error);
        showNotification("La suppression backend a échoué", 'error');
        return;
      }

      setVoeuxEnseignant(prev => prev.filter(v => v.id !== voeuId));

      if (seanceId) {
        setSurveillantsManuels(prev => ({
          ...prev,
          [seanceId]: Math.max(0, (prev[seanceId] || 1) - 1)
        }));
      }

      showNotification("Vœu retiré avec succès", 'success');

    } catch (error) {
      console.error(' Erreur retrait voeu:', error);
      showNotification("Erreur lors du retrait du vœu", 'error');
    }
  };

  useEffect(() => {
    const enseignantData = localStorage.getItem('enseignant');
    const matieresData = localStorage.getItem('matieresEnseignant');
    
    console.log("=== DÉBUT CHARGEMENT DASHBOARD ===");
    console.log("Enseignant dans localStorage:", enseignantData);
    console.log("Matieres dans localStorage:", matieresData);
    
    if (enseignantData) {
      try {
        const parsedEnseignant = JSON.parse(enseignantData);
        console.log("Enseignant parsé:", parsedEnseignant);
        
        let matieres = [];
        if (matieresData) {
          try {
            matieres = JSON.parse(matieresData);
            console.log("Matieres parsées:", matieres);
          } catch (e) {
            console.error("Erreur parsing matieresData:", e);
          }
        } else {
          console.warn("⚠️ Aucune matière dans localStorage!");
        }
        
        setEnseignant(parsedEnseignant);
        setMatieresEnseignant(matieres);
        
        chargerDonneesEnseignant(parsedEnseignant.id);
        
      } catch (error) {
        console.error(" Erreur parsing enseignant:", error);
        navigate('/login');
      }
    } else {
      navigate('/login');
    }
  }, [navigate]);

  if (loading) return <div className="loading">Chargement...</div>;
  if (error) return <div className="error">Erreur: {error}</div>;
  if (!enseignant) return <div className="error">Non connecté</div>;

  const monthName = currentMonth.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const selectedDateSessions = selectedDate ? getSessionsForDate(selectedDate) : [];
  const voeuxAfficher = getVoeuxSafely();

  return (
    <div className="dashboard-container">
      {/* Notification Card */}
      {notification.show && (
        <div className={`notification-card ${notification.type}`}>
          <div className="notification-content">
            <span className="notification-icon">
              {notification.type === 'success' && '✅'}
              {notification.type === 'error' && '❌'}
              {notification.type === 'warning' && '⚠️'}
              {notification.type === 'info' && 'ℹ️'}
            </span>
            <span className="notification-message">{notification.message}</span>
          </div>
          <button 
            className="notification-close"
            onClick={() => setNotification({ show: false, message: '', type: '' })}
          >
            ×
          </button>
        </div>
      )}

      <img className="header-logo" src="assets/fseg.png" alt="fseg logo" />
      <div className="header">
        <div className="text">Tableau de Bord Enseignant</div>
        <div className="underline"></div>
      </div>

      <div className="welcome-section">
        <div className="welcome-message">
          Bonjour <span className="highlight">{enseignant.prenom} {enseignant.nom}</span>
        </div>
        <div className="charge-info">
           Charge de surveillance: {voeuxAfficher.length}/{chargeSurveillance} séances
        </div>
        {validationEffectuee && (
          <div className="validation-status">
            ✅ Vos vœux ont été validés
          </div>
        )}
      </div>

      <div className="dashboard-content">
        <div className="layout-container">
          <div className="calendar-section">
            <div className="calendar-header">
              <h2>📅 Calendrier - {monthName}</h2>
              <div className="calendar-navigation">
                <button onClick={() => navigateMonth(-1)} className="nav-button">◀ Précédent</button>
                <button onClick={() => navigateMonth(1)} className="nav-button">Suivant ▶</button>
              </div>
            </div>

            <div className="calendar-grid">
              <div className="calendar-weekdays">
                {['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'].map(day => (
                  <div key={day} className="weekday-header">{day}</div>
                ))}
              </div>
              <div className="calendar-days-grid">
                {generateCalendar()}
              </div>
            </div>
            <div className="calendar-legend">
              <div className="legend-item">
                <div className="legend-color has-sessions"></div>
                <span>Sessions disponibles</span>
              </div>
              <div className="legend-item">
                <div className="legend-color enseignant-matiere-day"></div>
                <span>Vos matières (non choisissables)</span>
              </div>
              <div className="legend-item">
                <div className="legend-color today"></div>
                <span>Aujourd'hui</span>
              </div>
              <div className="legend-item">
                <div className="legend-color selected"></div>
                <span>Date sélectionnée</span>
              </div>
              <div className="legend-item">
                <div className="legend-color past-day"></div>
                <span>Date passée</span>
              </div>
            </div>
          </div>

          <div className="details-section">
            {selectedDate ? (
              <div className="sessions-details">
                <h3>Sessions du {selectedDate}</h3>
                {selectedDateSessions.length > 0 ? (
                  <div className="sessions-list">
                    {selectedDateSessions.map(session => {
                      const statut = getStatutSession(session);
                      const voeuExistant = voeuxAfficher.find(v => 
                        (v.seance?.id === session.id) || (v.seanceId === session.id)
                      );
                      const isEnseignantMatiere = isEnseignantMatiereSession(session);

                      const surveillantsActuels = surveillantsManuels[session.id] || 0;

                      return (
                        <div key={session.id} className={`session-card ${isEnseignantMatiere ? 'enseignant-matiere-card' : ''} ${statut.classe}`}>
                          <div className="session-header">
                            <span className="session-time">
                              🕒 {session.horaire.debut} - {session.horaire.fin}
                            </span>
                            <span className={`session-status ${statut.classe}`}>
                              {statut.icone} {statut.texte}
                            </span>
                          </div>
                          <div className="session-details">
                            <p><strong>Matière:</strong> {getMatiereNom(session, enseignant.id)}</p>
                            <p><strong>Salle:</strong> {session.salle}</p>
                            <p><strong>Horaire:</strong> {session.horaire.debut} - {session.horaire.fin}</p>
                            <p><strong>Surveillants:</strong> {surveillantsActuels}/{session.nbSurveillantsNecessaires}</p>
                            {isEnseignantMatiere && (
                              <p className="enseignant-matiere-note">
                                👨‍🏫 Vous êtes l'enseignant de cette matière
                              </p>
                            )}
                          </div>
                          <div className="session-actions">
                            {statut.eligible ? (
                              <button 
                                onClick={() => handleExprimerVoeu(session)}
                                className="action-btn choisir-btn"
                                disabled={validationEffectuee}
                              >
                                ✅ CHOISIR
                              </button>
                            ) : voeuExistant ? (
                              <button 
                                onClick={() => handleRetirerVoeu(voeuExistant.id)}
                                className="action-btn retirer-btn"
                                disabled={validationEffectuee}
                              >
                                🗑️ Retirer
                              </button>
                            ) : (
                              <button className="action-btn disabled-btn" disabled>
                                {statut.texte}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="no-sessions">Aucune session programmée</p>
                )}
              </div>
            ) : (
              <div className="no-selection">
                <h3>👆 Sélectionnez une date</h3>
                <p>Cliquez sur une date dans le calendrier</p>
              </div>
            )}
          </div>
        </div>

        {/* Section Mes Vœux */}
        <div className="mes-voeux-section">
          <div className="section-header">
            <h3>📋 Mes Vœux ({voeuxAfficher.length})</h3>
            <button 
              onClick={validerVoeux} 
              className="btn-valider-voeux"
              disabled={validationEffectuee || voeuxAfficher.length === 0}
            >
              {validationEffectuee ? '✅ Déjà Validés' : '✅ Valider mes vœux'}
            </button>
          </div>
          
          {voeuxAfficher.length > 0 ? (
            <div className="voeux-list">
              {voeuxAfficher.map(voeu => {
                const session = voeu.seance || sessionsExamen.find(s => s.id === voeu.seanceId);
                const isEnseignantMatiere = session ? isEnseignantMatiereSession(session) : false;

                return (
                  <div key={voeu.id} className={`voeu-item ${isEnseignantMatiere ? 'enseignant-matiere-item' : ''}`}>
                    <div className="voeu-info">
                      <div className="voeu-matiere">
                        <strong>{session ? getMatiereNom(session, enseignant.id) : "Matière inconnue"}</strong>
                        {voeu.source === 'frontend' && <span className="frontend-badge"></span>}
                        {voeu.source === 'backend' && <span className="backend-badge"></span>}
                        {voeu.valide && <span className="valide-badge">✅ Validé</span>}
                        {isEnseignantMatiere && <span className="enseignant-matiere-badge">👨‍🏫 Votre matière</span>}
                      </div>
                      <div className="voeu-details">
                        📅 {session?.date || "Date inconnue"}
                      </div>
                      <div className="voeu-details">
                        🕒 {session?.horaire?.debut || "09:00"} - {session?.horaire?.fin || "11:00"}
                      </div>
                      <div className="voeu-details">
                        📍 {session?.salle || "Salle inconnue"}
                      </div>
                    </div>
                    <button 
                      onClick={() => handleRetirerVoeu(voeu.id)}
                      className="action-btn retirer-btn"
                      disabled={validationEffectuee || isEnseignantMatiere}
                    >
                      🗑️ Retirer
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="no-voeux">
              <p>📭 Aucun vœu exprimé</p>
              <p className="hint">Sélectionnez une date dans le calendrier et cliquez sur "CHOISIR"</p>
            </div>
          )}
        </div>
      </div>

      <div className="logout-container">
        <div className="logout-btn" onClick={() => {
          localStorage.removeItem('enseignant');
          localStorage.removeItem('matieresEnseignant');
          navigate('/login');
        }}>
          Se Déconnecter
        </div>
      </div>
    </div>
  );
};

export default Dashboard;