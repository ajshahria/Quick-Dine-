import {
    BeefIcon,
    Building2Icon,
    CroissantIcon,
    FishIcon,
    LeafIcon,
    UtensilsCrossedIcon,
} from "lucide-react";

export const SOURCE_URL = "https://github.com/ajshahria/Quick-Dine-";
export const ISSUES_URL = `${SOURCE_URL}/issues`;

export const footerSections = [
    {
        title: "COMPANY",
        links: [
            { label: "About Us", path: "/about" },
            { label: "Partner with Us", path: "/partners" },
            { label: "Careers", path: "/careers" },
        ],
    },
    {
        title: "LEGAL",
        links: [
            { label: "Terms of Service", path: "/terms" },
            { label: "Privacy Policy", path: "/privacy" },
            { label: "Cookies", path: "/cookies" },
        ],
    },
];

export const bottomLinks = [
    { label: "Terms", path: "/terms" },
    { label: "Privacy", path: "/privacy" },
];

export const cuisines = [
    { name: "Italian", icon: UtensilsCrossedIcon, label: "ITALIAN" },
    { name: "Japanese", icon: FishIcon, label: "SUSHI" },
    { name: "French", icon: CroissantIcon, label: "FRENCH" },
    { name: "Rooftop", icon: Building2Icon, label: "ROOFTOP" },
    { name: "Steakhouse", icon: BeefIcon, label: "STEAKHOUSE" },
    { name: "Vegetarian", icon: LeafIcon, label: "VEGETARIAN" },
];
