import { useEffect, useRef } from 'react';

// Installed
import { Outlet, useNavigation, useNavigate } from 'react-router-dom';

// Components
import Header from "../components/blocks/Header";
import LinearLoading from '../components/blocks/LinearLoading';

// Functions
import { Claim } from '../functions/DecodedToken';

function DashboardLayout() {

  const refContainer = useRef();
  const navigation = useNavigation();
  const navigate = useNavigate();

  const access = {
    open: Claim("developAccess")
  }

  useEffect(() => {
    refContainer.current?.scrollIntoView({ behavior: "instant", block: "end", inline: "nearest" });

    if(!access.open)
      navigate("/");
  }, [])

  const loading = navigation.state == "loading";

  return (
    <>
      <Header disabled={loading} />

      <div className="container fade-in-slow" ref={refContainer}>
        <Outlet context={{ loading }} />
      </div>

      {/* Loading */}
      {loading && <LinearLoading size={30} />}
    </>
  )
}

export default DashboardLayout;