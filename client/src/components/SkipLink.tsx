export default function SkipLink() {
    const skip = () => {
        const main = document.querySelector<HTMLElement>("main");
        if (!main) return;
        main.tabIndex = -1;
        main.focus();
    };

    return (
        <button
            type="button"
            onClick={skip}
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-60 focus:bg-white focus:text-primary focus:px-4 focus:py-2 focus:text-sm focus:shadow-lg"
        >
            Skip to content
        </button>
    );
}
