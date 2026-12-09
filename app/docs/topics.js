import history from '@/content/docs/history.md';
import manageNames from '@/content/docs/manage-names.md';
import normalization from '@/content/docs/normalization.md';
import troubleshooting from '@/content/docs/troubleshooting.md';
import contracts from '@/content/docs/contracts.md';
import javascript from '@/content/docs/javascript.md';
import etherweb from '@/content/docs/etherweb.md';
import appAndData from '@/content/docs/app-and-data.md';
import subgraph from '@/content/docs/subgraph.md';
import ecosystem from '@/content/docs/ecosystem.md';

export const sections = [
  {
    title: 'Use Linagee',
    topics: [
      {
        slug: 'history',
        title: 'What is Linagee?',
        description: 'The original Ethereum registrar, the .og names around it, and how the project got here.',
        content: history,
      },
      {
        slug: 'manage-names',
        title: 'Register and manage names',
        description: 'Find a name, register it, transfer or wrap it, and manage resolution and records.',
        content: manageNames,
      },
      {
        slug: 'normalization',
        title: 'Name format and normalization',
        description: 'How .og labels become Ethereum keys and what happens to older spellings.',
        content: normalization,
      },
      {
        slug: 'troubleshooting',
        title: 'Troubleshooting',
        description: 'Check wallet access, stuck wrapping, failed transactions, and missing NFT artwork.',
        content: troubleshooting,
      },
    ],
  },
  {
    title: 'Build with Linagee',
    topics: [
      {
        slug: 'contracts',
        title: 'Contracts and name records',
        description: 'Ethereum addresses, ownership and controller rules, and the contract lifecycle.',
        content: contracts,
      },
      {
        slug: 'javascript',
        title: 'JavaScript SDK and React hooks',
        description: 'Install the npm packages, read names from Ethereum, and prepare wallet-signed writes.',
        content: javascript,
      },
      {
        slug: 'etherweb',
        title: 'EtherWeb and on-chain sites',
        description: 'How site files are stored, how gateways serve them, and where to start building.',
        content: etherweb,
      },
      {
        slug: 'app-and-data',
        title: 'App, APIs, and data sources',
        description: 'Run the web app locally and understand its Ethereum, subgraph, and NFT data sources.',
        content: appAndData,
      },
      {
        slug: 'subgraph',
        title: 'Linagee subgraph',
        description: 'Find the active deployment, check indexing health, and query names and ownership.',
        content: subgraph,
      },
      {
        slug: 'ecosystem',
        title: 'Ecosystem and source directory',
        description: 'Project repositories, community tools, historical demos, and ways to contribute.',
        content: ecosystem,
      },
    ],
  },
];

export const topics = sections.flatMap(section => section.topics);
