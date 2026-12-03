/* Mock data for the RCM Agent screen.

   The form fields mirror the existing application screen. The practices list
   is what the new include/exclude dropdown picks from. */
(function () {
  "use strict";

  var DATA = {
    /* The single RCM agent the screen configures, matching the live form. */
    agent: {
      voiceEnabled: true,
      recording: true,
      name: "Bella",
      gender: "Female",
      dailyLimit: 500,
      speakingSpeed: "Normal",
      tts: "Cartesia",
      voiceId: "Skylar (English, Spanish, German, Hindi, Portuguese, Italian)",
      languages: ["English"],
      twilio: "(220) 499-5613",
      forwarding: "(866) 650-0276",
      /* Practices this agent answers for. */
      practices: ["pr-charles", "pr-waldorf"],
    },

    /* Practices come from the PMS. Charles County is the one the campaign
       builder already uses; the rest are its siblings in the group. */
    practices: [
      { id: "pr-charles", name: "Charles County Dermatology Associates",
        specialty: "Dermatology", locations: 1, active: true },
      { id: "pr-waldorf", name: "Waldorf Skin & Laser",
        specialty: "Dermatology", locations: 2, active: true },
      { id: "pr-annapolis", name: "Annapolis Dermatology Group",
        specialty: "Dermatology", locations: 3, active: true },
      { id: "pr-bayview", name: "Bayview Dermatopathology",
        specialty: "Pathology", locations: 1, active: true },
      { id: "pr-potomac", name: "Potomac Cosmetic Center",
        specialty: "Cosmetic", locations: 1, active: true },
      { id: "pr-frederick", name: "Frederick Family Dermatology",
        specialty: "Dermatology", locations: 2, active: true },
      { id: "pr-rockville", name: "Rockville Hearing & Audiology",
        specialty: "Audiology", locations: 1, active: false },
      { id: "pr-silver", name: "Silver Spring Skin Institute",
        specialty: "Dermatology", locations: 2, active: true },
    ],
  };

  function practiceById(id) {
    for (var i = 0; i < DATA.practices.length; i++) {
      if (DATA.practices[i].id === id) return DATA.practices[i];
    }
    return null;
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  window.AD = { DATA: DATA, practiceById: practiceById, esc: esc };
})();
