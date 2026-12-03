import os
import random
import pandas as pd

# Seed for reproducibility so test cases stay consistent
random.seed(42)

CATALOGUE_ENTRIES = [
    # Verified classic & standard textbooks + clearly labelled synthetic curriculum books
    ("Python Crash Course", "Eric Matthes", "Programming", 2023, "No Starch Press", "Available",
     "A hands-on, project-based introduction to Python programming covering variables, lists, dictionaries, classes, file handling, testing, and building web and data visualization apps."),
    ("Fluent Python", "Luciano Ramalho", "Programming", 2022, "O'Reilly Media", "Checked Out",
     "Deep dive into Python's data model, data structures, functions as first-class objects, object-oriented idioms, decorators, and concurrency for writing Pythonic code."),
    ("Automate the Boring Stuff with Python", "Al Sweigart", "Programming", 2020, "No Starch Press", "Available",
     "Practical programming guide for beginners to automate everyday tasks like reading CSV and Excel files, web scraping, regex pattern matching, and file organization."),
    ("Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow", "Aurélien Géron", "Machine Learning", 2022, "O'Reilly Media", "Available",
     "End-to-end guide to building intelligent systems using Scikit-Learn for classical ML algorithms and TensorFlow/Keras for neural networks, CNNs, and sequence models."),
    ("Pattern Recognition and Machine Learning", "Christopher M. Bishop", "Machine Learning", 2006, "Springer", "Reference Only",
     "Comprehensive mathematical treatment of statistical pattern recognition, Bayesian methods, graphical models, kernel methods, and mixture models."),
    ("Introduction to Machine Learning with Python", "Andreas C. Müller & Sarah Guido", "Machine Learning", 2016, "O'Reilly Media", "Available",
     "Beginner-friendly guide to supervised and unsupervised learning, feature engineering, model evaluation metrics, and pipelines using Scikit-Learn."),
    ("Artificial Intelligence: A Modern Approach", "Stuart Russell & Peter Norvig", "Artificial Intelligence", 2020, "Pearson", "Available",
     "Foundational textbook covering intelligent agents, search algorithms, constraint satisfaction, knowledge representation, planning, probabilistic reasoning, and machine learning."),
    ("Building AI Agents with LLMs", "Dr. Kavita Nair", "Artificial Intelligence", 2025, "Atria Academic Press (Synthetic)", None,
     "Practical guide to tool-using agents, ReAct reasoning loops, structured function calling, memory management, and multi-agent specialist coordination."),
    ("Retrieval-Augmented Generation in Practice", "Rohan Kulkarni", "Natural Language Processing", 2025, "TechIndia Publishing (Synthetic)", "Available",
     "Covers text chunking strategies, dense vector embeddings, semantic similarity search with FAISS, metadata filtering, and grounding prompts to prevent LLM hallucinations."),
    ("Deep Learning", "Ian Goodfellow, Yoshua Bengio & Aaron Courville", "Deep Learning", 2016, "MIT Press", "Checked Out",
     "Authoritative textbook covering linear algebra and probability foundations, feedforward networks, regularization, optimization, convolutional networks, and sequence modeling."),
    ("Deep Learning with Python", "François Chollet", "Deep Learning", 2021, "Manning Publications", "Available",
     "Intuitive introduction to deep learning using Python and Keras, featuring computer vision, text classification, generative models, and practical best practices."),
    ("Natural Language Processing with Transformers", "Lewis Tunstall, Leandro von Werra & Thomas Wolf", "Natural Language Processing", 2022, "O'Reilly Media", "Available",
     "Hands-on guide to transformer architectures, tokenization, fine-tuning language models, text classification, question answering, and semantic search."),
    ("Speech and Language Processing", "Daniel Jurafsky & James H. Martin", "Natural Language Processing", 2024, "Pearson", None,
     "Comprehensive textbook on computational linguistics, n-grams, embeddings, sequence labeling, parsing, transformers, and dialogue systems."),
    ("Python for Data Analysis", "Wes McKinney", "Data Science", 2022, "O'Reilly Media", "Available",
     "Definitive guide to data wrangling, cleaning, transformation, grouping, and time-series analysis using Pandas, NumPy, and Jupyter."),
    ("Designing Data-Intensive Applications", "Martin Kleppmann", "Software Engineering", 2017, "O'Reilly Media", "Available",
     "Explores storage engines, data models, encoding formats, replication, partitioning, batch processing, and stream processing architectures."),
    ("Clean Code", "Robert C. Martin", "Software Engineering", 2008, "Prentice Hall", "Available",
     "Handbook of agile software craftsmanship focusing on meaningful naming, small functions, error handling, unit testing, and code refactoring."),
    ("Computer Vision: Algorithms and Applications", "Richard Szeliski", "Computer Vision", 2022, "Springer", "Reference Only",
     "Covers image formation, feature detection, segmentation, stereo vision, 3D reconstruction, and deep learning methods for visual recognition."),
    ("Practical OpenCV and Computer Vision with Python", "Meera Deshmukh", "Computer Vision", 2024, "Deccan Tech Press (Synthetic)", "Available",
     "Project-oriented guide to image filtering, edge detection, contour analysis, object tracking, and medical image preprocessing in Python."),
    ("Mathematics for Machine Learning", "Marc Peter Deisenroth, A. Aldo Faisal & Cheng Soon Ong", "Mathematics", 2020, "Cambridge University Press", "Available",
     "Bridges the gap between mathematical theory and ML algorithms, covering linear algebra, analytic geometry, matrix decompositions, vector calculus, and probability."),
    ("Linear Algebra and Learning from Data", "Gilbert Strang", "Mathematics", 2019, "Wellesley-Cambridge Press", None,
     "Connects matrix factorizations, singular value decomposition, optimization, and gradient descent directly to deep learning and data science."),
]

SUBJECT_TEMPLATES = {
    "Artificial Intelligence": [
        ("Foundations of Agentic AI Systems", "Arjun Menon", "Covers autonomous agents, tool invocation, planning, reflection loops, and safety guardrails for enterprise workflows."),
        ("Multi-Agent Collaboration and Orchestration", "Sneha Iyer", "Explores role-based specialist agents, task delegation, state management, and evaluation of multi-step reasoning."),
        ("Symbolic and Statistical AI Methods", "Vikram Rao", "Compares heuristic search, logic-based inference, Bayesian networks, and modern neural architectures."),
    ],
    "Machine Learning": [
        ("Applied Supervised Learning in Python", "Neha Sharma", "Practical coverage of regression, decision trees, random forests, gradient boosting, cross-validation, and hyperparameter tuning."),
        ("Unsupervised Learning and Anomaly Detection", "Siddharth Verma", "Focuses on K-Means clustering, DBSCAN, Isolation Forest, PCA, and outlier detection on tabular business datasets."),
        ("Feature Engineering and Model Evaluation", "Ananya Bose", "Teaches precision, recall, F1-score, ROC-AUC, handling imbalanced datasets, and preventing data leakage."),
    ],
    "Programming": [
        ("Data Structures and Algorithms in Python", "Karthik Subramanian", "Clear explanations of arrays, hash maps, linked lists, trees, recursion, sorting, and Big-O complexity analysis."),
        ("Object-Oriented Python Design", "Priya Nair", "Covers classes, inheritance, composition, dunder methods, dataclasses, and modular package design."),
        ("Testing and Debugging Python Applications", "Rahul Chatterjee", "Hands-on guide to writing unit tests with pytest, mocking external APIs, exception handling, and logging."),
    ],
    "Data Science": [
        ("SQL and Relational Databases for Analytics", "Divya Krishnan", "Covers SELECT queries, JOINs, GROUP BY aggregations, window functions, indexing, and schema normalization."),
        ("ETL Pipelines and Data Cleaning with Pandas", "Manish Tiwari", "Step-by-step workflows for ingesting messy CSVs, validating schemas, handling nulls, and building automated reports."),
        ("Exploratory Data Analysis and Visualization", "Pooja Joshi", "Techniques for summarizing distributions, spotting outliers, and communicating insights clearly with charts."),
    ],
    "Deep Learning": [
        ("PyTorch Fundamentals for Beginners", "Aditya Kulkarni", "Covers tensors, autograd, custom Dataset classes, training loops, GPU acceleration, and saving model checkpoints."),
        ("Sequence Models and Attention Mechanisms", "Ritu Agarwal", "Explains RNNs, LSTMs, self-attention, positional encoding, and how transformers process sequential text data."),
    ],
    "Natural Language Processing": [
        ("Vector Databases and Semantic Search", "Varun Malhotra", "Explains dense embeddings, cosine similarity, FAISS indexing, hybrid keyword-vector search, and retrieval evaluation metrics."),
        ("Prompt Engineering and Grounded Generation", "Shruti Deshpande", "Techniques for structured outputs, few-shot prompting, citation grounding, and mitigating LLM hallucinations."),
    ],
    "Computer Vision": [
        ("Medical Image Analysis with Deep Learning", "Dr. Sanjay Hegde", "Introduces DICOM formats, image segmentation, classification pipelines, and responsible AI assistance in radiology."),
        ("Convolutional Neural Networks in Practice", "Nandini Rao", "Covers image augmentation, transfer learning with ResNet and EfficientNet, and object detection fundamentals."),
    ],
    "Mathematics": [
        ("Probability and Statistics for Data Science", "Prof. Rajeshwari M", "Covers probability distributions, Bayes theorem, hypothesis testing, confidence intervals, and correlation analysis."),
        ("Optimization Techniques for Machine Learning", "Harishankar Pillai", "Explains convex functions, gradients, stochastic gradient descent, Adam optimizer, and loss landscapes."),
    ],
    "Software Engineering": [
        ("Building REST APIs with FastAPI", "Nikhil Shetty", "Practical guide to Pydantic validation, async endpoints, HTTP status codes, environment variables, and API testing."),
        ("Git, GitHub, and Collaborative Workflows", "Deepak Nambiar", "Covers commits, branching, pull requests, resolving merge conflicts, and writing clear technical documentation."),
    ],
}

PUBLISHERS = [
    "Atria Academic Press (Synthetic)",
    "Deccan Tech Press (Synthetic)",
    "TechIndia Publishing (Synthetic)",
    "Bengaluru Computing Books (Synthetic)",
]

AVAILABILITY_OPTIONS = ["Available", "Checked Out", "Reference Only", None]


def build_catalogue(total_books: int = 250) -> pd.DataFrame:
    records = []
    book_counter = 1

    # 1. Add the 20 curated base records first
    for title, author, subject, year, pub, avail, desc in CATALOGUE_ENTRIES:
        records.append({
            "book_id": f"BK-{book_counter:04d}",
            "title": title,
            "author": author,
            "subject": subject,
            "publication_year": year,
            "publisher": pub,
            "availability": avail,
            "description": desc,
        })
        book_counter += 1

    # 2. Generate remaining synthetic curriculum records up to total_books
    subjects = list(SUBJECT_TEMPLATES.keys())
    editions = ["1st Edition", "2nd Edition", "Lab Manual", "Practical Workbook", "Reference Guide", "Concise Edition"]
    levels = ["Beginner's", "Applied", "Modern", "Essential", "Comprehensive", "Hands-On"]

    while len(records) < total_books:
        subject = random.choice(subjects)
        base_title, author, base_desc = random.choice(SUBJECT_TEMPLATES[subject])
        edition = random.choice(editions)
        level = random.choice(levels)
        year = random.randint(2018, 2026)
        pub = random.choice(PUBLISHERS)
        # Intentionally leave ~25% of availability values as None to test "no invented availability"
        avail = random.choices(AVAILABILITY_OPTIONS, weights=[0.45, 0.20, 0.10, 0.25])[0]

        full_title = f"{level} {base_title} ({edition})"
        full_desc = (
            f"{base_desc} Designed for B.Tech students and practitioners looking for structured explanations, "
            f"worked examples, and real-world implementation exercises in {subject}."
        )

        records.append({
            "book_id": f"BK-{book_counter:04d}",
            "title": full_title,
            "author": author,
            "subject": subject,
            "publication_year": year,
            "publisher": pub,
            "availability": avail,
            "description": full_desc,
        })
        book_counter += 1

    return pd.DataFrame(records)


if __name__ == "__main__":
    os.makedirs("data", exist_ok=True)
    df = build_catalogue(250)
    output_path = os.path.join("data", "sample_books.csv")
    df.to_csv(output_path, index=False)
    print(f"Generated {len(df)} records at {output_path}")
    print("\nSubject distribution:")
    print(df["subject"].value_counts())
    print("\nAvailability distribution (including missing/NaN):")
    print(df["availability"].value_counts(dropna=False))
    