import kagglehub
from kagglehub import KaggleDatasetAdapter

df = kagglehub.load_dataset(
    KaggleDatasetAdapter.PANDAS,
    "zara2099/e-commerce-personalized-recommendation-dataset",
    "",
)
print(df.shape)
print(df.head())
