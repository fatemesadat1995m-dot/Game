
/* =====================================
   NEON RIFT - Eitaa Integration
   ===================================== */

const EitaaGame = (() => {
    const webApp = window.Eitaa?.WebApp || null;

    let currentPage = "home";
    const pageHistory = [];

    function init() {
        if (!webApp) {
            console.log("Browser mode");
            return;
        }

        webApp.ready();

        if (webApp.expand) {
            webApp.expand();
        }

        webApp.BackButton.onClick(goBack);
        updateBackButton();

        console.log("NEON RIFT connected to Eitaa");
    }

    function updateBackButton() {
        if (!webApp) return;

        if (currentPage === "home") {
            webApp.BackButton.hide();
        } else {
            webApp.BackButton.show();
        }
    }

    function navigate(page) {
        if (page === currentPage) return;

        pageHistory.push(currentPage);
        currentPage = page;

        updateBackButton();

        window.dispatchEvent(
            new CustomEvent("neon:pagechange", {
                detail: { page }
            })
        );
    }

    function goBack() {
        if (pageHistory.length === 0) {
            currentPage = "home";
        } else {
            currentPage = pageHistory.pop();
        }

        updateBackButton();

        window.dispatchEvent(
            new CustomEvent("neon:pagechange", {
                detail: { page: currentPage }
            })
        );
    }

    // ارسال Init Data برای اعتبارسنجی سرور
    async function authenticate(apiUrl) {
        if (!webApp || !webApp.initData) {
            throw new Error("Eitaa Init Data unavailable");
        }

        const response = await fetch(
            apiUrl + "/api/auth",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    initData: webApp.initData
                })
            }
        );

        if (!response.ok) {
            throw new Error("Authentication failed");
        }

        return await response.json();
    }

    function getInitData() {
        return webApp?.initData || "";
    }

    function isEitaa() {
        return !!webApp;
    }

    function notify(message) {
        if (webApp?.showAlert) {
            webApp.showAlert(message);
        } else {
            alert(message);
        }
    }

    init();

    return {
        navigate,
        goBack,
        authenticate,
        getInitData,
        isEitaa,
        notify
    };
})();

window.EitaaGame = EitaaGame;
