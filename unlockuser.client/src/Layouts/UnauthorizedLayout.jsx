// Installed
import { Outlet, useNavigation, } from 'react-router-dom';

// Components
import LinearLoading from '../components/blocks/LinearLoading';
import Header from '../components/blocks/Header';


function UnauthorizedLayout() {

    const navigation = useNavigation();


    const loading = navigation.state === "loading";

    // This layout is used for public pages that do not require authentication
    return (
        <>
            <Header forbidden={true} />
            <main className="container d-column jc-start fade-in-slow" >
                <Outlet />

                {/* Loading */}
                {loading && <LinearLoading size={30} />}
            </main>
        </>
    )
}

export default UnauthorizedLayout;