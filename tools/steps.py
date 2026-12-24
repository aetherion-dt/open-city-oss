"""Steps shared by the browser checks."""


def unfold(page, selector):
    """Open the folded group of the first screen that holds a link."""
    page.wait_for_selector(selector, state="attached")
    group = page.locator(".hmMore details").filter(has=page.locator(selector))
    if group.count() and group.first.get_attribute("open") is None:
        group.first.locator("summary").click()


def press(page, selector):
    """Click a link of the first screen, unfolding its group when needed."""
    unfold(page, selector)
    page.click(selector)
