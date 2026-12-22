import React, {useState} from 'react'
import Layout from '../Components/Layout';
import DisposalQueueD from '../Data/DisposalQueue';

function DisposalQueue() {
    const [sidebarOpen, setSidebarOpen] = useState(true);

    const toggleSidebar = () => {
        setSidebarOpen(!sidebarOpen);
    };
    return (
        <Layout>
            <DisposalQueueD/>
        </Layout>
    )
}

export default DisposalQueue