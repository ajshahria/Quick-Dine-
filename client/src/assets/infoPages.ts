const info = {
    about: {
        title: "About QuickDine",
        intro: "QuickDine is a table reservation platform for diners, restaurant owners and administrators. It began as a Web Programming Lab project at Metropolitan University and is now a portfolio project.",
        sections: [
            { heading: "What it does", body: "Diners find a restaurant and reserve a table. Owners manage their restaurant, bookings and insights. Administrators decide which restaurants are listed." },
            { heading: "What makes it interesting", body: "Two people can try to book the last seats at the same moment. QuickDine settles that inside a database transaction, so only one of them succeeds and the other is told straight away." },
            { heading: "Is it real?", body: "The software is real and running, but the restaurants are sample listings. A booking here does not reserve a seat at an actual venue." },
        ],
    },
    partners: {
        title: "Partner with us",
        intro: "Restaurant owners can list a restaurant and manage it from one dashboard.",
        sections: [
            { heading: "1. Create an owner account", body: "Choose Sign Up and tick \"I am a Restaurant Owner / Manager\"." },
            { heading: "2. Submit your restaurant", body: "Add the description, photo, seating capacity and dining times. Your listing stays hidden while an administrator reviews it." },
            { heading: "3. Take bookings", body: "After approval, diners can find and book your restaurant. You can confirm visits, handle cancellations and see how busy each time slot is." },
        ],
    },
    careers: {
        title: "Careers",
        intro: "QuickDine is a portfolio project, not a company, so there are no open jobs.",
        sections: [
            { heading: "Contribute instead", body: "The source code is on GitHub, linked at the bottom of every page. Bug reports and pull requests are welcome." },
        ],
    },
    terms: {
        title: "Terms of service",
        intro: "QuickDine is a demonstration. Please read these points before you create an account.",
        sections: [
            { heading: "Sample restaurants", body: "Listings are sample data. A confirmed booking does not reserve a seat at a real venue, and no payment is ever taken." },
            { heading: "Your account", body: "Give accurate details, keep your password private and use one that you do not use anywhere else. Do not enter anyone else's personal details without their permission." },
            { heading: "Fair use", body: "Do not disrupt the service, try to reach other people's data or post abusive reviews. Accounts and listings that do may be removed." },
            { heading: "No guarantee", body: "The service is provided as it is. It may be unavailable, change or be reset at any time, and stored data may be deleted." },
        ],
    },
    privacy: {
        title: "Privacy policy",
        intro: "This page lists what QuickDine stores and why.",
        sections: [
            { heading: "What is stored", body: "Your name, email address, optional phone number and a one-way hash of your password. A sign-up that is never confirmed is deleted after 24 hours. Each booking also stores the contact details, party size, occasion and special requests you enter. Reviews show your name publicly." },
            { heading: "Who can see it", body: "The restaurant you book sees that booking's contact details and requests. Administrators can see accounts and recent bookings. QuickDine does not sell data or show adverts." },
            { heading: "Where it is kept", body: "The website is hosted by Vercel, the API by Render, data by MongoDB Atlas and uploaded restaurant photos by Cloudinary. Brevo delivers account emails, so it receives your email address." },
            { heading: "Deleting your data", body: "There is no self-service deletion yet. Open an issue on GitHub to ask for it, and leave personal details out of the issue because it is public." },
        ],
    },
    cookies: {
        title: "Cookies",
        intro: "QuickDine uses two cookies. Both are needed to sign in, and neither tracks you.",
        sections: [
            { heading: "qd_session", body: "Keeps you signed in for one hour. Scripts on the page cannot read it, and signing out ends it on the server too." },
            { heading: "qd_csrf", body: "Stops other websites from sending requests in your name. It lasts one hour." },
            { heading: "Browser storage", body: "The last list of featured restaurants is saved in your browser for up to a day, so the home page appears sooner. It contains nothing about you." },
        ],
    },
};

export type InfoPageKey = keyof typeof info;
export const infoPages: Record<InfoPageKey, { title: string; intro: string; sections: { heading: string; body: string }[] }> = info;
