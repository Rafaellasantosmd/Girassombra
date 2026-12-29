// Amostra do GTFS da SMTR (cópia de 07/05/2026): três linhas, com alguns pontos de cada sentido.
// "antigo" é o código provisório que ainda aparece no GTFS e pode aparecer na busca.
export const LINHAS = [
  { id: "O0164AAA0A", numero: "164", antigo: "LECD136", nome: "Terminal Gentileza - Leme", sentidos: [
    { id: "0", destino: "Leme", pontos: ["Terminal Gentileza", "Praça Marcos Tamoyo", "CIEP Agostinho Neto", "Pinheiro Guimarães", "Paula Freitas", "Prado Júnior", "Anchieta", "Leme (Praça Almirante Júlio de Noronha)"] },
    { id: "1", destino: "Terminal Gentileza", pontos: ["Leme (Praça Almirante Júlio de Noronha)", "Anchieta", "Hilário de Gouveia", "Metrô Siqueira Campos", "General Polidoro", "Real Grandeza", "Visconde de Silva", "Terminal Gentileza"] },
  ] },
  { id: "O0352AAA0A", numero: "352", nome: "Riocentro - Candelária", sentidos: [
    { id: "0", destino: "Candelária", pontos: ["Riocentro", "Centro Aquático Maria Lenk", "Henriete Morineau", "Gabinal", "Refinaria de Manguinhos", "Aires Pinto", "Cidade Nova", "Candelária"] },
    { id: "1", destino: "Riocentro", pontos: ["Candelária", "Praça Onze", "Péter Lund", "Fiocruz", "Centro Metropolitano", "Centro Aquático Maria Lenk", "Francisco de Paula", "Riocentro"] },
  ] },
  { id: "O0636AAA0A", numero: "636", nome: "Merck - Saens Peña", sentidos: [
    { id: "0", destino: "Saens Peña", pontos: ["Merck", "Estação IPASE", "Ernani Cardoso", "Gomes Serpa", "CMS Milton Fortes Magarão", "Grão Pará", "Gastão Penalva", "Saens Peña (Praça Aldir Blanc)"] },
    { id: "1", destino: "Merck", pontos: ["Saens Peña (Praça Aldir Blanc)", "Tijolinho", "Eduardo Raboeira", "Doutor Bulhões", "Estação Quintino", "Ana Teles", "Guanabara do Tanque", "Merck"] },
  ] },
];
