import React, { useLayoutEffect } from 'react';
import About from './About.jsx';
import TimeLocation from './TimeLocation.jsx';
import Registration from './Registration.jsx';
import Rules from './Rules.jsx';
import MateriLomba from './MateriLomba.jsx';
import JuknisPenilaianSection from './JuknisPenilaianSection.jsx';
import TataTertib from './TataTertib.jsx';
import Prizes from './Prizes.jsx';
import DenahSection from './DenahSection.jsx';
import FaqContact from './FaqContact.jsx';

export default function LandingDetails({ onOpenPeta3D }) {
  // Native fragment navigation can run before the deferred sections exist.
  useLayoutEffect(() => {
    const id = window.location.hash.slice(1);
    if (id && id !== 'home') document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <>
      <About />
      <TimeLocation onOpenPeta3D={onOpenPeta3D} />
      <Registration />
      <Rules />
      <MateriLomba />
      <JuknisPenilaianSection />
      <TataTertib />
      <Prizes />
      <DenahSection />
      <FaqContact />
    </>
  );
}
