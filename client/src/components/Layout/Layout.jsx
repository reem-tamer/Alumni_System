// Outlet is to create common layouts ( header, sidebar, or footer) for a group of related pages 
//  and rendering based on the URL of the page
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import './Layout.css';

// export default is to allow all project files to use this layout 
export default function Layout() {
  return (
    // used to define the user interface the component will render.
    // we made app layout we put the sidebar inside it (the general layout for all pages)
    // and another layout for the main content of the page (based on)
    // we then call outlet so based on the page, it will appear in this main layout 
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">  
        <Outlet />
      </main>
    </div>
  );
}
