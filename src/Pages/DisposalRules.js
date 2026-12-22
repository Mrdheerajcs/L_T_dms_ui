import React, {useState} from 'react'
import Layout from '../Components/Layout';
import DisposalRulesD from '../Data/DisposalRules';

function DisposalRules() {
    const [sidebarOpen, setSidebarOpen] = useState(true);

    const toggleSidebar = () => {
        setSidebarOpen(!sidebarOpen);
    };
    return (
        <Layout>
            <DisposalRulesD/>
        </Layout>
    )
}

export default DisposalRules