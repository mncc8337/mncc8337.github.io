# mncc8337.github.io
my stupid webpage, now made using my own static site generator

## file metadata
- `title`: page title. type `String`, required
- `creation_date`: creation date. type `String`, required
- `description`: page description. type `String`, optional, default ""
- `is_directory_index`: flag to generate file index as page content. type `Bool`, optional, default `False`
- `article`, an article or not, this will enable the comment section and the creation date below page title. type `Bool`, optional, default `True`
- `comment_section`: include the comment section, auto enable if `article` is true. type `Bool`, optional, default `False`
- `only_for_styling`: skip markdown parsing, title/subtitle generation. use the raw file content as page content. type `Bool`, optional, default `False`
- `only_for_metadata`: skip generating html from the markdown, only use the markdown for the metadata; expected another index.html to go along with it. type `Bool`, optional, default `False`

modified dates are generated upon commiting
