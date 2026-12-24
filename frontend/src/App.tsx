import { Route, Routes, useParams } from 'react-router';
import AppFooter from './components/AppFooter';
import AppHeader from './components/AppHeader';
import GlossaryPage from './glossary/GlossaryPage';
import { useInAppLinks } from './in-app-links';
import RegisterPage from './pages/auth/RegisterPage';
import CampaignPage from './pages/campaigns/CampaignPage';
import CampaignsPage from './pages/campaigns/CampaignsPage';
import JoinPage from './pages/campaigns/JoinPage';
import DicePage from './pages/dice/DicePage';
import SignInPage from './pages/auth/SignInPage';
import HomePage from './pages/home/HomePage';
import NotFoundPage from './pages/not-found/NotFoundPage';
import SrdPage from './srd/SrdPage';

// /glossary/<category>/<entry>, both optional
function GlossaryRoute() {
  const { category, entry } = useParams();
  return <GlossaryPage category={category} entry={entry} />;
}

// Developer view of the raw import: /srd/<category>
function SrdRoute() {
  const { category } = useParams();
  return <SrdPage category={category} />;
}

// /play/<campaign id>. Keyed by the id, so another campaign starts from a clean page.
function CampaignRoute() {
  const { campaignId = '' } = useParams();
  return <CampaignPage key={campaignId} id={campaignId} />;
}

// Layout shared by every page: header and footer around the page of the current address
export default function App() {
  useInAppLinks();

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <AppHeader />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/play" element={<CampaignsPage />} />
        <Route path="/play/:campaignId" element={<CampaignRoute />} />
        <Route path="/join" element={<JoinPage />} />
        <Route path="/dice" element={<DicePage />} />
        <Route path="/glossary/:category?/:entry?" element={<GlossaryRoute />} />
        <Route path="/srd/:category?" element={<SrdRoute />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <AppFooter />
    </>
  );
}
