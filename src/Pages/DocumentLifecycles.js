import React, {useState} from 'react'
import Layout from '../Components/Layout';
import DocumentLifecycleComponent from '../Data/DocumentLifecycle';

function DocumentLifecycles() {
    const [sidebarOpen, setSidebarOpen] = useState(true);

    const toggleSidebar = () => {
        setSidebarOpen(!sidebarOpen);
    };
    return (
        <Layout>
            <DocumentLifecycleComponent/>
        </Layout>
    )
}

export default DocumentLifecycles