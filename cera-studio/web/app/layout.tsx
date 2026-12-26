import '@fontsource/gloock/latin-400.css';
import '@fontsource-variable/schibsted-grotesk/wght.css';
import StudioShell from '../components/StudioShell';
import './globals.css';
import Nav from '../components/Nav';
export const metadata={title:'CERA Studio · Companion Lab',description:'Explore measured protein datasets in a retrospective algorithm arena.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body><a className="skip" href="#main">Skip to content</a><Nav/><StudioShell/><main id="main" tabIndex={-1}>{children}</main></body></html>}